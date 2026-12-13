import Icon from "@cloudscape-design/components/icon";
import styles from "./record-protection.module.css";

// Default records have a deletion guard independent of optional record protection.
export function RecordProtection() {
  return (
    <span className={styles.status}>
      <Icon name="status-stopped" size="small" />
      Not protected
    </span>
  );
}
