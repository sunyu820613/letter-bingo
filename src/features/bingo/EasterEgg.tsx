import type { Locale } from "../../i18n/translations";
import type { EasterEgg as EasterEggKind } from "./easterEggLogic";
import styles from "./EasterEgg.module.css";

type Props = {
  kind: EasterEggKind;
  locale: Locale;
  motion: "low" | "balanced" | "high";
  message: string;
  sign: string;
};

export const EasterEgg = ({ kind, locale, motion, message, sign }: Props) => (
  <div
    className={`${styles.reward} ${styles[motion]}`}
    aria-live="polite"
    aria-label={message}
    data-easter-egg={kind}
    data-locale={locale}
  >
    <span className={styles.announce}>{message}</span>
    <strong className={styles.rewardMessage}>{sign}</strong>
    {kind === "rocket" && (
      <div className={styles.rocketScene} aria-hidden="true">
        <i className={styles.rocketBody} />
        <i className={styles.rocketWindow} />
        <i className={styles.rocketFlame} />
      </div>
    )}
    {kind === "balloons" && (
      <div className={styles.balloonScene} aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <i />
      </div>
    )}
    {kind === "mole" && (
      <div className={styles.moleScene} aria-hidden="true">
        <div className={styles.moleBody}>
          <i className={styles.molePawLeft} />
          <i className={styles.molePawRight} />
          <i className={styles.moleHead}>
            <i className={styles.moleEyeLeft} />
            <i className={styles.moleEyeRight} />
            <i className={styles.moleNose} />
            <i className={styles.moleMouth} />
            <i className={styles.moleCheekLeft} />
            <i className={styles.moleCheekRight} />
          </i>
          <b>{sign}</b>
        </div>
        <i className={styles.mound} />
      </div>
    )}
  </div>
);
