# Hosted zones

## Find and open a zone

1. Open **Hosted zones**. Filter by part of a name, such as `example`.
2. Click a zone name to open its records. Select a row and open the details panel for an overview from the list.
3. Use the table gear to change page size, visible columns, line wrapping, or row striping.

<figure>
  <img src="./assets/screenshots/08-find-hz.png" alt="Filter hosted zones by name and select a result to inspect its details.">
  <figcaption>Filter hosted zones by name and select a result to inspect its details.</figcaption>
</figure>


## Create a hosted zone

1. Choose **Create hosted zone** and enter `example.net`.
2. Select **Public hosted zone**, keep the Standard tier, and optionally add a description and a tag.
3. Choose **Create hosted zone**. Open the new zone and verify that it contains default NS and SOA record sets.

For the private-zone workflow, choose **Private hosted zone** and fill in its VPC association. The association is simulated.

<figure>
  <img src="./assets/screenshots/09a-create-hz.png" alt="Choose Create hosted zone from the hosted zones list.">
  <figcaption>Choose Create hosted zone from the hosted zones list.</figcaption>
</figure>

<figure>
  <img src="./assets/screenshots/09b-create-hz.png" alt="Fill in the hosted zone form and submit it.">
  <figcaption>Fill in the hosted zone form and submit it.</figcaption>
</figure>


## Edit a hosted zone

1. Open the zone and choose **Edit hosted zone**.
2. Update the description and choose **Save changes**.
3. Reopen the zone and expand **Hosted zone details** to verify the new description. Use the tags tab to review tags.

<figure>
  <img src="./assets/screenshots/10-edit-hz.png" alt="Select a hosted zone and choose Edit from the toolbar.">
  <figcaption>Select a hosted zone and choose Edit from the toolbar.</figcaption>
</figure>


## Delete a hosted zone

1. Open a disposable zone and choose **Delete zone**. Remove any custom records first if the console reports that the zone still contains records.
2. Follow the confirmation prompt and submit.
3. Return to the list and verify that the zone is gone.

<figure>
  <img src="./assets/screenshots/11-delete-hz.png" alt="Select a hosted zone and confirm its deletion.">
  <figcaption>Select a hosted zone and confirm its deletion.</figcaption>
</figure>

