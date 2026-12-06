"use client";
export default function Error({ reset }: { reset: () => void }) {
  return (
    <div className="empty-page glass">
      <h1>A moment to regroup.</h1>
      <p>
        Something interrupted this view. Your saved workspace is still in this
        browser.
      </p>
      <button onClick={reset} className="primary">
        Try again
      </button>
    </div>
  );
}
