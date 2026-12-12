export function ArchivePlayerFrame({ url, name }: { url: string; name: string }) {
  return (
    <iframe
      className="archive-player"
      src={url}
      width="100%"
      height={52}
      title={`Internet Archive player for ${name}`}
      referrerPolicy="strict-origin-when-cross-origin"
    />
  );
}
