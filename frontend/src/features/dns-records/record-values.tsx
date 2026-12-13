import styles from "./record-values.module.css";

export function RecordValues({ values }: { values: string[] }) {
  return (
    <div className={styles.values}>
      {values.map((value, index) => (
        <div key={index} title={value} className={styles.value}>
          {value}
        </div>
      ))}
    </div>
  );
}
