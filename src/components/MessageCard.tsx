import type { GardenMessage } from '../garden/Garden';

interface MessageCardProps {
  message: GardenMessage | null;
  onClose: () => void;
}

/** Romantic note shown when a flower is tapped. */
export function MessageCard({ message, onClose }: MessageCardProps) {
  if (!message) return null;
  return (
    <div className="message-layer" onClick={onClose}>
      <article className="message-card" key={message.title + message.body} onClick={(e) => e.stopPropagation()}>
        <p className="message-title">{message.title}</p>
        <p className="message-body">{message.body}</p>
        <button className="btn btn-ghost" onClick={onClose}>Keep walking 🌸</button>
      </article>
    </div>
  );
}
