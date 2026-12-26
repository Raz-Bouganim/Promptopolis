import { type CSSProperties, useMemo, useState } from "react";
import {
  COATS,
  FIRST_LOOK,
  HAIRS,
  NAME_LIMIT,
  ROLE_LIMIT,
  SKINS,
  type You,
  type YourLook,
} from "../../../core/you.ts";
import { BoxForm } from "./BoxForm.tsx";
import { PixelPicture } from "./PixelPicture.tsx";
import { PERSON_HEIGHT, PERSON_WIDTH, person, yourLook } from "./world-map/art/people.ts";
import type { Color } from "./world-map/art/palette.ts";
import styles from "./YouForm.module.css";

interface YouFormProps {
  /** `null` to make a new character. */
  you: You | null;
  /** @returns whether it was saved */
  onSave: (you: You) => Promise<boolean>;
  onClose: () => void;
}

export function YouForm({ you, onSave, onClose }: YouFormProps): JSX.Element {
  const [name, setName] = useState(you?.name ?? "");
  const [role, setRole] = useState(you?.role ?? "");
  const [look, setLook] = useState(you?.look ?? FIRST_LOOK);
  const [isSaving, setIsSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const picture = useMemo(() => person(yourLook(look), "down", 0), [look]);

  const save = async (): Promise<void> => {
    if (!name.trim()) {
      setProblem("Give your character a name.");
      return;
    }
    setProblem(null);
    setIsSaving(true);
    const isSaved = await onSave({ name, role, look });
    setIsSaving(false);
    if (isSaved) onClose();
    else setProblem("Your character couldn't be saved.");
  };

  return (
    <BoxForm
      title={you ? "Your character" : "Create your character"}
      action="Save"
      isBusy={isSaving}
      problem={problem}
      onSubmit={() => void save()}
      onClose={onClose}
    >
      <div className={styles.columns}>
        <PixelPicture
          picture={picture}
          width={PERSON_WIDTH}
          height={PERSON_HEIGHT}
          className={styles.portrait}
        />
        <div className={styles.fields}>
          <label>
            Name
            <input
              autoFocus
              value={name}
              maxLength={NAME_LIMIT}
              onChange={(e) => {
                setName(e.target.value);
                setProblem(null);
              }}
            />
          </label>
          <div className={styles.look}>
            <Swatches
              title="Skin"
              options={SKINS}
              chosen={look.skin}
              colorOf={(skin) => yourLook({ ...look, skin }).skin.base}
              onChoose={(skin) => setLook({ ...look, skin })}
            />
            <Swatches
              title="Hair"
              options={HAIRS}
              chosen={look.hair}
              colorOf={(hair) => yourLook({ ...look, hair }).hair[0]}
              onChoose={(hair) => setLook({ ...look, hair })}
            />
            <Swatches
              title="Coat"
              options={COATS}
              chosen={look.coat}
              colorOf={(coat) => yourLook({ ...look, coat }).coat.base}
              onChoose={(coat) => setLook({ ...look, coat })}
            />
          </div>
        </div>
      </div>
      <label>
        Your role
        <textarea
          rows={3}
          value={role}
          maxLength={ROLE_LIMIT}
          placeholder="Senior backend developer. I prefer small changes and short answers."
          onChange={(e) => setRole(e.target.value)}
        />
        <span className={styles.hint}>
          Every agent you start from now on is told this. Agents already here don&apos;t change.
        </span>
      </label>
    </BoxForm>
  );
}

interface SwatchesProps<T extends YourLook[keyof YourLook]> {
  title: string;
  options: readonly T[];
  chosen: T;
  colorOf: (option: T) => Color;
  onChoose: (option: T) => void;
}

function Swatches<T extends YourLook[keyof YourLook]>({
  title,
  options,
  chosen,
  colorOf,
  onChoose,
}: SwatchesProps<T>): JSX.Element {
  return (
    <fieldset className={styles.swatches}>
      <legend>{title}</legend>
      {options.map((option) => (
        <label
          key={option}
          className={styles.swatch}
          title={option}
          style={{ "--swatch": `rgb(${colorOf(option).join(" ")})` } as CSSProperties}
        >
          <input
            type="radio"
            name={title}
            aria-label={option}
            checked={option === chosen}
            onChange={() => onChoose(option)}
          />
        </label>
      ))}
    </fieldset>
  );
}
