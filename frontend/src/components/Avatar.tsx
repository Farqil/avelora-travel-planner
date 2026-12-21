interface AvatarProps {
  name: string;
  url?: string | null;
  size?: number;
}

/** profile photo, or the person's initials when there is none. */
export function Avatar({ name, url, size = 36 }: AvatarProps) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join('');

  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.4 }}>
      {url ? <img src={url} alt="" /> : initials}
    </span>
  );
}
