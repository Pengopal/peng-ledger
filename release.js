export function releaseInfo(r, current) {
  if (r.draft || r.prerelease || !/^v\d+\.\d+\.\d+$/.test(r.tag_name))
    throw Error();
  const version = r.tag_name.slice(1);
  if (version.localeCompare(current, "en", { numeric: true }) <= 0) return null;
  const asset = r.assets.find(
    (a) => a.name === "Peng-Ledger-" + version + ".apk",
  );
  if (!/^sha256:[a-f0-9]{64}$/.test(asset?.digest)) throw Error();
  return { version, sha: asset.digest.slice(7), size: asset.size };
}
