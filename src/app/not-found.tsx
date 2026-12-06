import Link from "next/link";
export default function NotFound() {
  return (
    <div className="empty-page glass">
      <span className="eyebrow">A little off the trail</span>
      <h1>This page isn’t here.</h1>
      <p>Your workspace is right where you left it.</p>
      <Link href="/" className="primary">
        Back to overview
      </Link>
    </div>
  );
}
