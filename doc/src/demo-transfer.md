# Zone import and export

## Import a BIND zone file

1. Open a zone and choose **Import zone file** on the Records tab.
2. Browse for the [sample BIND zone file](https://github.com/bakayu/not-route53/blob/master/examples/import.example.zone) or paste its contents. The sample uses relative record names so it works in any zone without conflicting records.

```zone
; Relative owner names use the selected hosted zone.
$TTL 300
@ IN MX 10 mail
www IN A 192.0.2.10
    IN A 192.0.2.11
www IN AAAA 2001:db8::10
mail IN A 192.0.2.20
alias IN CNAME www
@ IN TXT ("reviewer" " fixture")
ptr IN PTR www
_sip._tcp IN SRV 10 5 5060 www
@ IN CAA 0 issue "ca.example"
delegated IN NS ns.example.
```

3. Review the live preview and choose **Import**. Return to the zone to verify the new records.

Try pasting an invalid IPv4 value to see the preview block import. Default apex NS and SOA records are skipped. A conflict with any other existing record rejects the whole import. The input limit is 32,768 characters.

<figure>
  <img src="./assets/screenshots/16a-import.png" alt="Choose Import zone file from the records toolbar.">
  <figcaption>Choose Import zone file from the records toolbar.</figcaption>
</figure>

<figure>
  <img src="./assets/screenshots/16b-import.png" alt="Paste the BIND file, review the parsed records, and choose Import.">
  <figcaption>Paste the BIND file, review the parsed records, and choose Import.</figcaption>
</figure>


## Export a zone

1. Open the Records tab and choose **Export zone**.
2. Choose **JSON** or **BIND** and open the downloaded file to inspect the records. Both formats include the default records. JSON is export only.

<figure>
  <img src="./assets/screenshots/17-export.png" alt="Open Export zone and choose a download format.">
  <figcaption>Open Export zone and choose a download format.</figcaption>
</figure>

