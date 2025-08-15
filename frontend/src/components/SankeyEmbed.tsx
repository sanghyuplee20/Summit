import React, { useRef, useEffect } from "react";

interface SankeyEmbedProps {
  sankeyInputText: string;
  iframeSrc?: string; // Optional: Allow overriding the source URL
  iframeTitle?: string;
  width?: string;
  height?: string;
}

const SankeyEmbed: React.FC<SankeyEmbedProps> = ({
  sankeyInputText,
  iframeSrc = "/sankey/index.html", // Default source
  iframeTitle = "Sankey Diagram",
  width = "100%",
  height = "600px",
}) => {
  const sankeyIframeRef = useRef<HTMLIFrameElement>(null);

  // Effect to send data to the iframe once it loads
  useEffect(() => {
    const iframe = sankeyIframeRef.current;

    const handleIframeLoad = () => {
      if (iframe && iframe.contentWindow) {
        // Use the prop value here
        iframe.contentWindow.postMessage(
          sankeyInputText,
          window.location.origin,
        );
      } else {
        console.error(
          "Iframe or contentWindow not available after load (from SankeyEmbed).",
        );
      }
    };

    if (iframe) {
      iframe.addEventListener("load", handleIframeLoad);

      // Cleanup function to remove the listener
      return () => {
        if (iframe) {
          iframe.removeEventListener("load", handleIframeLoad);
        }
      };
    }
    // Only re-run if the input text changes
  }, [sankeyInputText, iframeSrc]); // Include iframeSrc in dependencies in case it changes

  return (
    <iframe
      ref={sankeyIframeRef}
      src={iframeSrc}
      title={iframeTitle}
      style={{ width: width, height: height, border: "none" }}
      className="bg-white rounded shadow" // Keep existing styling
    ></iframe>
  );
};

export default SankeyEmbed;
