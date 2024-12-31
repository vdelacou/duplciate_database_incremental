# duplciate_database_incremental

To install dependencies:

```bash
bun install
```

To run:

```bash
bun run index.ts
```

This project was created using `bun init` in bun v1.1.38. [Bun](https://bun.sh) is a fast all-in-one JavaScript runtime.

This project is a simple ETL pipeline that reads data from a source database, processes it, and writes it to a target database or storage service in csv or parquet format.

The project is designed to be run as a cron job or a scheduled task.

For your source dabase your need to select a column that will be used to partition the data. This column should be a date column.
You also need to give the name of the column that will be used to identify the row.

The script will read the last processed timestamp from the metadata service. If the timestamp is not found, it will start processing from the beginning of the data.
This script will write the last processed timestamp to the metadata service after the process is complete.
This script will partition the data by the partition field and process each partition in parallel.
This script will write the data to the target database or storage service in csv or parquet format.
This script will use the `etlHandler` function to process the data.
This script will use the `etlMetadataService` to read and write the last processed timestamp.
This script will use the `etlRepositoryService` to fetch the data from the source database.
This script will use the `etlStorageService` to write the data to the target database or storage service.
This script will use the `etlLogger` to log the data to the console.
This script will use the `etlConfig` to configure the script.

The partition date should be a date column and it should be a created date column. It cannot be a date that will move other time. if not the partition will not work.
A update date column will not work as a partition date. But it's needed to update the data in the target database or storage service.

You can define your partition size by giving the number of minutes. Do not change it, or you will have to delete all the data in the target database or storage service and rerun the script.
At each run, you can define the batch size of data to be processed.

The repository service will fetch the earlist partition date and the latest partition date.


For your target database or storage service, you need to define a `write` method that will write the data to the target database or storage service.
For your source database, you need to define a `fetchByBatch` method that returns a list of rows to be processed.

# TODO

- [ ] After finish the new created time stamp, also run the script with updated time stamp and update the data in the target database or storage service.
- [ ] Add a config to refresh all. Start from the beginning, delete all the data in the target database or storage service and rerun the script.
- [ ] If database has a soft delete, use the `deleted_at` column to filter the data. If not, download the primary key and use it to filter and delete the data time to time.


# How to deploy

```
gcloud config set project oa-apmena-spacexpoc-ap-np
gcloud auth application-default set-quota-project oa-apmena-spacexpoc-ap-np
```


```
docker build --pull -t duplicate-database-to-csv:latest .
docker tag duplicate-database-to-csv:latest gcr.io/oa-apmena-spacexpoc-ap-np/duplicate-database-to-csv:latest
docker push gcr.io/oa-apmena-spacexpoc-ap-np/duplicate-database-to-csv:latest
```



```
gcloud run services update duplicate-database-to-csv --region asia-southeast1 --image gcr.io/oa-apmena-spacexpoc-ap-np/duplicate-database-to-csv:latest
```

```
curl -X POST \
  https://duplicate-database-to-csv-258001588416.asia-southeast1.run.app \
  -H "Authorization: Bearer $(gcloud auth print-identity-token)"
```