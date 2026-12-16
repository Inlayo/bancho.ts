import { useEffect, useRef, useState } from "react";
import "./ScrollingText.css";

export function ScrollingText({
  text,
  className = "",
  minLength = 32,
  maxVisibleCharacters = 32,
}: {
  text: string;
  className?: string;
  minLength?: number;
  maxVisibleCharacters?: number | null;
}) {
  const viewportRef = useRef<HTMLSpanElement>(null);
  const contentRef = useRef<HTMLSpanElement>(null);
  const prefixRef = useRef<HTMLSpanElement>(null);
  const [overflows, setOverflows] = useState(false);
  const [viewportMaxWidth, setViewportMaxWidth] = useState<string>();
  const shouldScroll = overflows && text.trim().length > minLength;

  useEffect(() => {
    const viewport = viewportRef.current;
    const content = contentRef.current;
    const prefix = prefixRef.current;
    if (!viewport || !content) return;

    const measure = () => {
      const needsCharacterWindow =
        maxVisibleCharacters !== null &&
        text.trim().length > maxVisibleCharacters;
      const prefixWidth = needsCharacterWindow
        ? prefix?.getBoundingClientRect().width
        : undefined;
      setViewportMaxWidth(
        prefixWidth !== undefined ? `${prefixWidth}px` : undefined,
      );
      setOverflows(
        needsCharacterWindow && prefixWidth !== undefined
          ? content.scrollWidth > prefixWidth + 1
          : content.scrollWidth > viewport.clientWidth + 1,
      );
    };
    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(content);
    if (prefix) observer.observe(prefix);
    return () => observer.disconnect();
  }, [maxVisibleCharacters, text]);

  return (
    <span
      ref={viewportRef}
      className={`scrolling-text ${className}`}
      title={text}
      aria-label={text}
      style={viewportMaxWidth ? { maxWidth: viewportMaxWidth } : undefined}
    >
      {maxVisibleCharacters !== null &&
        text.trim().length > maxVisibleCharacters && (
          <span ref={prefixRef} className="scrolling-text-measure" aria-hidden="true">
            {text.slice(0, maxVisibleCharacters)}
          </span>
        )}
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
