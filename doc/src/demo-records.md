# DNS records

## Find and inspect records

Open a hosted zone and stay on **Records**. Filter by name or value, narrow by type, and select a row to open record details. The table gear controls visible columns, pagination, wrapping, and striping. The details panel lets you copy the name and values.

<figure>
  <img src="./assets/screenshots/12-filter-record.png" alt="Filter the records table and select a matching record.">
  <figcaption>Filter the records table and select a matching record.</figcaption>
</figure>


## Create records

1. Choose **Create record**. In Quick create, enter `www` as the record name, select **A**, and enter `192.0.2.10` as the value.
2. Set TTL to 300 seconds. Leave **Simple routing** selected.
3. Submit and verify the full name and value in the records table.

<figure>
  <img src="./assets/screenshots/13a-create-rec.png" alt="Choose Create record from the records toolbar.">
  <figcaption>Choose Create record from the records toolbar.</figcaption>
</figure>

<figure>
  <img src="./assets/screenshots/13b-qc-1.png" alt="Enter the record name, type, value, and TTL in Quick create.">
  <figcaption>Enter the record name, type, value, and TTL in Quick create.</figcaption>
</figure>


To try the wizard, switch from Quick create, choose **Simple routing**, and proceed to **Configure records**. Choose **Define simple record**, fill in the fields, save the draft, and submit the table of drafts with **Create records**.

<figure>
  <img src="./assets/screenshots/13c-wizard-1.png" alt="Choose Simple routing and continue to the next wizard step.">
  <figcaption>Choose Simple routing and continue to the next wizard step.</figcaption>
</figure>

<figure>
  <img src="./assets/screenshots/13d-wizard-2.png" alt="Define a record in the wizard and save it to the draft list.">
  <figcaption>Define a record in the wizard and save it to the draft list.</figcaption>
</figure>


## Edit a record

1. Select one record and choose **Edit record**.
2. In the editor, change the TTL to 600 and choose **Save**.
3. Verify the new TTL in the table. Default NS and SOA records have fixed names and types and cannot be deleted individually.

<figure>
  <img src="./assets/screenshots/14-edit-record.png" alt="Select a record, open the editor, and save the changed TTL.">
  <figcaption>Select a record, open the editor, and save the changed TTL.</figcaption>
</figure>


## Bulk operations

1. In Quick create, use **Add another record** to add `api` and `mail` as A records with different values. In the wizard, use **Define simple record** for each draft instead.
2. Submit once to create the whole batch. To test validation, try two drafts with the same name and type and confirm that neither is saved.
3. Back in the table, select the custom records you want to remove, choose **Delete records**, and confirm. The same flow works for one record.

The batch succeeds or fails as a unit. Splits large payloads into smaller batches to stay within the 4 KiB request limit.

<figure>
  <img src="./assets/screenshots/15-record-bulk.png" alt="Use Add another record to submit multiple drafts together.">
  <figcaption>Use Add another record to submit multiple drafts together.</figcaption>
</figure>

