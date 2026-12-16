import { useEffect, useRef, useState } from "react";
import "./ScrollingText.css";

export function ScrollingText({
  text,
  className = "",
  minLength = 32,
  maxWidth,
}: {
  text: string;
  className?: string;
  minLength?: number;
  maxWidth?: string;
}) {
  const viewportRef = useRef<HTMLSpanElement>(null);
  const contentRef = useRef<HTMLSpanElement>(null);
  const [overflows, setOverflows] = useState(false);
  const shouldScroll = overflows && text.trim().length >= minLength;

  useEffect(() => {
    const viewport = viewportRef.current;
    const content = contentRef.current;
    if (!viewport || !content) return;

    const measure = () => {
      setOverflows(content.scrollWidth > viewport.clientWidth + 1);
    };
    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(content);
    return () => observer.disconnect();
  }, [text]);

  return (
    <span
      ref={viewportRef}
      className={`scrolling-text ${className}`}
      title={text}
      aria-label={text}
      style={maxWidth ? { maxWidth } : undefined}
    >
      <span
        className={`scrolling-text-track${shouldScroll ? " scrolling-text-track-active" : ""}`}
        aria-hidden="true"
      >
        <span ref={contentRef}>{text}</span>
        {shouldScroll && <span>{text}</span>}
      </span>
    </span>
  );
}
