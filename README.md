# Database ETL Pipeline

A high-performance ETL (Extract, Transform, Load) pipeline built with Bun.js that incrementally processes data from PostgreSQL and writes it to Google Cloud Storage in CSV format.

## Features

- 🚀 High-performance ETL using Bun.js runtime
- 📊 Incremental data processing with timestamp-based partitioning
- 🔄 Handles both new records (created) and updated records
- 📁 Writes data to Google Cloud Storage in CSV format
- 🔍 Robust error handling and logging
- 🎯 Support for multiple data types (consumers, purchases)
- ⏱️ Partition-based processing for efficient data handling

## Prerequisites

- [Bun](https://bun.sh) v1.1.38 or higher
- PostgreSQL database
- Google Cloud Storage bucket
- Google Cloud service account with appropriate permissions

## Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd <project-directory>
```

2. Install dependencies:
```bash
bun install
```

3. Configure environment variables:
```bash
# Database configuration
DB_HOST=your-db-host
DB_NAME=your-db-name
DB_PASSWORD=your-db-password

# Google Cloud configuration
GOOGLE_CLOUD_PROJECT=oa-apmena-spacexpoc-ap-np-id
GOOGLE_CLOUD_BUCKET=your-bucket-name
```

## Usage

The application exposes two HTTP endpoints for processing different data types:

### Process Consumer Data
```bash
curl -X POST \
   https://duplicate-database-to-csv-258001588416.asia-southeast1.run.app/consumers \
  -H "Authorization: Bearer $(gcloud auth print-identity-token)"
```

### Process Purchase Data
```bash
curl -X POST \
  https://duplicate-database-to-csv-258001588416.asia-southeast1.run.app/purchases \
  -H "Authorization: Bearer $(gcloud auth print-identity-token)"
```

## Architecture

The ETL pipeline follows a modular architecture with clear separation of concerns:

- **Core Logic** (`src/core/`): Contains the main ETL processing logic
- **Infrastructure** (`src/infrastructure/`): Implements storage, repository, and metadata services
- **Apps** (`src/apps/`): Contains specific implementations for different data types

### Data Flow

1. **Extract**: Data is read from PostgreSQL using timestamp-based incremental loading
2. **Transform**: Data is organized into partitions based on timestamps
3. **Load**: Processed data is written to Google Cloud Storage in CSV format
4. **Metadata**: Last processed timestamps are tracked for incremental processing

## Deployment

### Build Docker Image

```bash
docker build --pull -t duplicate-database-to-csv:latest .
docker tag duplicate-database-to-csv:latest gcr.io/oa-apmena-spacexpoc-ap-np/duplicate-database-to-csv:latest
docker push gcr.io/oa-apmena-spacexpoc-ap-np/duplicate-database-to-csv:latest
```

### Deploy to Cloud Run

```bash
gcloud run services update duplicate-database-to-csv \
  --region asia-southeast1 \
  --image gcr.io/oa-apmena-spacexpoc-ap-np/duplicate-database-to-csv:latest
```

## Development

### Project Structure

```
src/
├── apps/                    # Application-specific implementations
├── core/                    # Core ETL logic
├── infrastructure/          # External service implementations
└── common/                 # Shared utilities and types
```

### Running Locally

```bash
bun run src/index.ts
```

### Testing

```bash
bun test
```

## Configuration

### Partition Settings

- Consumer data: 7-day partitions
- Purchase data: 7-day partitions

Partition sizes can be configured in the respective app configuration files.

### Database Configuration

The application supports the following PostgreSQL settings:
- Connection pooling
- SSL support (configurable)
- Timestamp handling in native format

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the LICENSE file for details.
