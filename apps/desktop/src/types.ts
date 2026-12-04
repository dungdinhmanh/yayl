/* Small UI-facing types shared by the shell and its hooks. */

export type Lang = "vi" | "en";

export interface Notice {
  title: string;
  text: string;
  error?: boolean;
}
