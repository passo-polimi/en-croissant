export function platform(): string {
  return "android";
}

export function type(): string {
  return "linux";
}

export function osType(): string {
  return "linux";
}

export function family(): string {
  return "unix";
}

export function eol(): string {
  return "\n";
}

export function arch(): string {
  return "aarch64";
}

export function version(): string {
  return "15";
}

export function locale(): Promise<string | null> {
  return Promise.resolve("it-IT");
}

export function hostname(): Promise<string | null> {
  return Promise.resolve("xiaomi-15-preview");
}
