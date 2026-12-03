/** Plain JSON for audit snapshots: bigint → number (rupiah fits), Date → ISO string. */
export function toJson(value: unknown): unknown {
  return JSON.parse(JSON.stringify(value, (_k, v: unknown) => (typeof v === 'bigint' ? Number(v) : v)));
}
