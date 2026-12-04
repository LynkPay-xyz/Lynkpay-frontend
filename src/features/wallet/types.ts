export type WalletConnection = { address: string; passphrase: string; network: string };

export interface WalletAdapter {
  connect(): Promise<WalletConnection>;
  current(): Promise<WalletConnection>;
  sign(envelope: string, wallet: WalletConnection): Promise<string>;
}
