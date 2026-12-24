export default function Card({ as: Tag = "div", className = "", hover = false, children, ...props }) {
  return (
    <Tag
      className={`card ${hover ? "hover:-translate-y-0.5 hover:shadow-card-hover" : ""} ${className}`}
      {...props}
    >
      {children}
    </Tag>
  );
}
