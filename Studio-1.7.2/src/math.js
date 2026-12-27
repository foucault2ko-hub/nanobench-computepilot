export function markup(text, escape) {
  const pieces = text.split(
    /(```[\s\S]*?(?:```|$)|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$\$[\s\S]*?\$\$|\$(?!\s)[^$\n]+?\$)/g,
  );
  return pieces
    .map((part, i) => {
      if (i % 2 === 0)
        return escape(part).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
      if (part.startsWith("```"))
        return (
          "<pre>" +
          escape(
            part
              .slice(3)
              .replace(/```$/, "")
              .replace(/^(python|sql|cpp)\n/, "")
              .trim(),
          ) +
          "</pre>"
        );
      const display = part.startsWith("\\[") || part.startsWith("$$");
      const len = part.startsWith("$") && !display ? 1 : 2;
      if (part.length > 8192) return escape(part);
      try {
        return katex.renderToString(part.slice(len, -len), {
          displayMode: display,
          throwOnError: true,
          trust: false,
          strict: "error",
          maxExpand: 500,
          maxSize: 20,
        });
      } catch {
        return escape(part);
      }
    })
    .join("");
}
