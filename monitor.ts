import { exec } from "node:child_process";
import { URL } from "node:url";

type ServiceState = "UP" | "DOWN";

export type MonitorConfig = {
  name: string;
  url: string;
  interval: number;
  lostInterval: number;
  failThreshold: number;
  strategy: "ping" | "http" | "https";
  webhook?: string;
};

export class Monitor {
  private lostCount = 0;
  private intervalId?: number;
  private currentInterval: number;
  private state: ServiceState = "UP";
  private running = false;

  constructor(private readonly config: MonitorConfig) {
    this.currentInterval = config.interval;
  }

  start() {
    this.schedule();
  }

  stop() {
    if (this.intervalId) clearTimeout(this.intervalId);
  }

  private schedule() {
    this.intervalId = setTimeout(async () => {
      await this.hit();
      this.schedule();
    }, this.currentInterval);
  }

  private async hit() {
    if (this.running) return;
    this.running = true;

    const success = await this.check();

    this.handleResult(success);

    this.running = false;
  }

  private async httpStrategy(timeout: number): Promise<boolean> {
    const controller = new AbortController();
    const limit = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(this.config.url, {
        signal: controller.signal,
      });
      clearTimeout(limit);
      return response.ok;
    } catch (error: any) {
      console.error(`Error fetching ${this.config.url}:`, error.message);
      clearTimeout(limit);
      return false;
    }
  }

  private pingStrategy(timeout: number): Promise<boolean> {
    return new Promise((resolve) => {
      let hostname: string;
      try {
        hostname = new URL(this.config.url).hostname;
      } catch {
        hostname = this.config.url;
      }

      const tm = setTimeout(() => {
        proc.kill();
        clearTimeout(tm);
        console.error(`Ping timeout for ${hostname}`);
        resolve(false);
      }, timeout);

      const cmd = `ping -c 1 -W ${Math.floor(timeout / 1000)} ${hostname}`;
      console.log(`Executing command: ${cmd}`);
      const proc = exec(cmd, (error) => {
        if (error) {
          console.error(`Ping error for ${hostname}:`, error.message);
          resolve(false);
        } else {
          resolve(true);
        }
      });

      clearTimeout(tm);
    });
  }

  private check(): Promise<boolean> {
    if (this.config.strategy === "ping") {
      return this.pingStrategy(3000);
    }
    return this.httpStrategy(2000);
  }

  private handleResult(success: boolean) {
    if (success) {
      this.lostCount = 0;

      if (this.state === "DOWN") {
        this.state = "UP";
        this.currentInterval = this.config.interval;
        this.sendRecoveryAlert();
      }

      return;
    }

    // Failed
    this.lostCount++;

    // Increase interval after first failure
    this.currentInterval = this.config.lostInterval;

    if (this.state === "UP" && this.lostCount >= this.config.failThreshold) {
      this.state = "DOWN";
      this.sendDownAlert();
    }
  }

  private sendDownAlert() {
    console.info(`🔴 ${this.config.name} DOWN`);
    if (!this.config.webhook) return;
    notifyDiscordChannel({
      webhookUrl: this.config.webhook,
      serviceName: this.config.name,
      serviceUrl: this.config.url,
      status: "DOWN",
    });
  }

  private sendRecoveryAlert() {
    console.info(`🟢 ${this.config.name} RECOVERED`);
    if (!this.config.webhook) return;
    notifyDiscordChannel({
      webhookUrl: this.config.webhook,
      serviceName: this.config.name,
      serviceUrl: this.config.url,
      status: "UP",
    });
  }
}

export async function notifyDiscordChannel(params: {
  webhookUrl: string;
  serviceName: string;
  serviceUrl: string;
  status: ServiceState;
  errorMessage?: string;
}) {
  const { webhookUrl, serviceName, serviceUrl, status, errorMessage } = params;
  if (!webhookUrl) return;

  const isDown = status === "DOWN";

  const color = isDown ? 0xff3b30 : 0x34c759;

  const statusText = isDown ? "SERVICE DOWN" : "SERVICE RECOVERED";
  const timestamp = new Date().toISOString();

  const embed = {
    title: `🚨 ${serviceName} — ${statusText}`,
    color,
    fields: [
      {
        name: "Service",
        value: serviceName,
        inline: true,
      },
      {
        name: "URL",
        value: serviceUrl,
        inline: true,
      },
      {
        name: "Status",
        value: status,
        inline: true,
      },
      {
        name: "Event Time",
        value: `<t:${Math.floor(Date.now() / 1000)}:F>`, // Discord pretty format
      },
      {
        name: "Detail",
        value: errorMessage ||
          (isDown
            ? "No response from service"
            : "Service is responding correctly"),
      },
    ],
    footer: {
      text: "Service Monitor",
    },
    timestamp, // ISO → Discord displays it nicely
  };

  const formData = new FormData();
  formData.append(
    "payload_json",
    JSON.stringify({
      embeds: [embed],
    }),
  );

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      console.error(
        "Error sending message to Discord:",
        response.status,
        response.statusText,
      );
    }
  } catch (err) {
    console.error("Webhook request failed:", err);
  }
}
