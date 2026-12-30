import type { MessageImage } from "../../../../shared/messages-ipc.ts";
import styles from "./ImageStrip.module.css";

interface ImageStripProps {
  images: readonly MessageImage[];
  onRemove: (image: MessageImage) => void;
}

/** The images that go with a message. */
export function ImageStrip({ images, onRemove }: ImageStripProps): JSX.Element {
  return (
    <ul className={styles.strip} aria-label="Attached images">
      {images.map((image, i) => (
        <li key={i} title={image.name}>
          <img src={`data:${image.mediaType};base64,${image.data}`} alt={image.name} />
          <button type="button" aria-label={`Remove ${image.name}`} onClick={() => onRemove(image)}>
            ✕
          </button>
        </li>
      ))}
    </ul>
  );
}
