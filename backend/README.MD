# Kaina Fresh — Backend API

A minimal, dependency-free PHP API: a small custom router, `mysqli` for the database, a lightweight migration system, and JWT-based auth for protected routes. No framework, no Composer packages.

## Table of Contents

- [Requirements](#requirements)
- [Getting Started](#getting-started)
- [Configuration](#configuration)
- [Architecture](#architecture)
- [Migrations](#migrations)
- [API Reference](#api-reference)
  - [Auth](#auth)
  - [Pages & Page Sections (CMS)](#pages--page-sections-cms)
  - [Settings](#settings)
  - [Navigation Links](#navigation-links)
  - [Team](#team)
  - [Units](#units)
  - [Products](#products)
  - [Stocks](#stocks)
  - [HR — Departments](#hr--departments)
  - [HR — Employee Profiles](#hr--employee-profiles)
  - [HR — Trainings](#hr--trainings)
  - [HR — Incidents](#hr--incidents)
  - [Farm Management](#farm-management)
- [Database Import Notes](#database-import-notes)
- [Troubleshooting](#troubleshooting)

## Requirements

- PHP 7.4+ with the `mysqli` extension enabled
- MySQL / MariaDB

## Getting Started

Run PHP's built-in dev server from the `backend/` directory:

```bash
php -S 127.0.0.1:8000
```

The API is now available at `http://127.0.0.1:8000`. Routes are defined in [routes/api.php](routes/api.php); `index.php` is the entrypoint — it autoloads classes, sets CORS headers, and dispatches the router.

> The frontend's `VITE_API_BASE_URL` must point at this address for local development.

## Configuration

### Database

The connection config lives in [config/database.php](config/database.php#L1-L9) and reads from environment variables, falling back to defaults if unset:

| Variable      | Default      |
| ------------- | ------------ |
| `DB_HOST`     | `127.0.0.1`  |
| `DB_PORT`     | `3306`       |
| `DB_NAME`     | `kainafresh` |
| `DB_USER`     | `root`       |
| `DB_PASSWORD` | _(empty)_    |

Create a `.env` file in `backend/` with the variable names above **exactly** — the config only reads `DB_NAME` / `DB_USER`, not `DB_DATABASE` / `DB_USERNAME`, so using those names will silently fall back to the defaults instead of erroring:

```env
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=kainafresh
DB_USER=root
DB_PASSWORD=
```

The database itself (not just its tables) is created by running:

```bash
php create_db.php
```

### JWT Secret

[core/JWT.php](core/JWT.php) reads its signing secret from the `JWT_SECRET` environment variable (falls back to a default string if unset — fine for local dev, **not** for production).

Generate a strong secret:

```bash
php -r "echo bin2hex(random_bytes(32));"
# or
openssl rand -hex 32
```

Add it to `.env`:

```env
JWT_SECRET=your_generated_secret_here
```

Restart the dev server after changing `.env`. In production, store the secret in a proper secret manager — never commit it.

### Password reset email

Password reset links use `FRONTEND_URL` as the frontend origin (defaults to `https://kainafresh.rw`) and require SMTP settings. The current mail provider settings are `smtp.kainafresh.rw`, port `465`, SSL, and `info@kainafresh.rw` for SMTP authentication. Copy the SMTP variables from `.env.example` into `backend/.env` and set `MAIL_PASSWORD` to that account's password. The backend loads `backend/.env` at startup; variables already set in the process environment take precedence. Do not commit credentials.

Run pending migrations before using password reset:

```bash
php migrations/MigrationRunner.php migrate
```

## Architecture

```
backend/
├── config/          Database config
├── core/             Router, Request, Database (mysqli wrapper), JWT, UploadHelper
├── middleware/        AuthMiddleware (JWT bearer-token check)
├── controllers/       HTTP request handlers
├── models/            Model.php (base ActiveRecord-style class) + entity models
├── migrations/         Migration system (base class, generator, CLI runner, migration files)
├── routes/api.php     All route definitionsphp migrations/MigrationRunner.php
├── uploads/            Uploaded files (logos, product images, ...)
└── index.php           Entrypoint: autoload, CORS, dispatch
```

**Models** extend a base `Model` class that provides `all()`, `find()`, `create()`, `update()`, `delete()`:

```php
class Page extends Model
{
    protected $table = 'pages';
}
```

**Controllers** handle HTTP requests and return JSON. Routes with a 4th `'auth'` argument in `routes/api.php` are protected — they run through `AuthMiddleware` and require a valid `Authorization: Bearer <token>` header.

## Migrations

Migration base classes and the CLI runner live in `migrations/`; individual migration files live in `migrations/migrations/`.

| File                                                                   | Purpose                                                                                                              |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| [migrations/Migration.php](migrations/Migration.php)                   | Abstract base class. Implement `up()` / `down()`; use `createTable()`, `dropTable()`, `addColumn()`, `dropColumn()`. |
| [migrations/MigrationGenerator.php](migrations/MigrationGenerator.php) | Scaffolds new migration files.                                                                                       |
| [migrations/MigrationRunner.php](migrations/MigrationRunner.php)       | CLI to create, run, roll back, and inspect migrations.                                                               |

```bash
# Scaffold a new migration
php migrations/MigrationRunner.php make create_users_table
php migrations/MigrationRunner.php make add_phone_to_users_table alter

# Run pending migrations
php migrations/MigrationRunner.php migrate

# Roll back (default: last batch)
php migrations/MigrationRunner.php rollback [steps]

# Check status
php migrations/MigrationRunner.php status
```

The runner tracks executed files/batches in a `migrations` table it creates automatically.

A migration class extends `Migration` and implements `up()`/`down()`:

```php
class CreatePagesTable extends Migration
{
    public function up()
    {
        $this->createTable('pages', [
            ['name' => 'title', 'type' => 'VARCHAR', 'length' => 255],
            // ...
        ]);
    }

    public function down()
    {
        $this->dropTable('pages');
    }
}
```

See `migrations/migrations/` for real examples, including foreign-key constraints added via raw SQL after `createTable()` (e.g. `products.unit_id → units.id`, `stocks.productid → products.id`).

## API Reference

Base URL: `http://127.0.0.1:8000`. All responses are JSON with a `success` boolean. Routes marked **🔒 Auth** require `Authorization: Bearer <token>`.

### Auth

| Method | Endpoint             | Description           |
| ------ | -------------------- | --------------------- |
| GET    | `/api/health`        | Health check          |
| POST   | `/api/auth/register` | Register a user       |
| POST   | `/api/auth/login`    | Log in, returns a JWT |

### Pages & Page Sections (CMS)

The CMS is built on two tables: `pages` and `page_sections`, related one-to-many (`page_sections.page_id → pages.id`, `ON DELETE CASCADE`).

```
pages                          page_sections
├── id                         ├── id
├── title                      ├── page_id  (FK → pages.id)
├── slug           ────────┐   ├── type
├── status                 └──►├── title
├── seo_title                  ├── content   (JSON)
├── seo_description            ├── settings  (JSON)
├── seo_image_id                ├── position
├── created_at                  ├── status
└── updated_at                  ├── created_at
                                 └── updated_at
```

**Page status**: `draft` (editable, not public) or `published` (live).

**Dynamic page architecture**: rather than hard-coding each page, content is stored as an ordered list of sections. `type` tells the frontend which component to render, `content` holds the actual copy, `settings` holds presentation config, and `position` controls order:

```json
{
  "type": "hero",
  "title": "About Us",
  "content": {
    "heading": "ABOUT US",
    "subheading": "Bridging Rwanda's fertile land with global markets."
  },
  "settings": {
    "alignment": "center"
  },
  "position": 0,
  "status": "active"
}
```

For example, an About page might be composed of `hero`, `story`, `vision`, `mission`, `team`, and `partners` sections — each a separate `page_sections` row, reorderable independently of the page itself.

#### Routes

| Method | Endpoint                                   | Description                        |
| ------ | ------------------------------------------ | ---------------------------------- |
| GET    | `/api/pages`                               | List pages                         |
| GET    | `/api/pages/{id}`                          | Get a page by ID                   |
| GET    | `/api/pages/slug/{slug}`                   | Get a page (with sections) by slug |
| POST   | `/api/pages`                               | Create a page                      |
| PUT    | `/api/pages/{id}`                          | Update a page                      |
| DELETE | `/api/pages/{id}`                          | Delete a page                      |
| GET    | `/api/pages/{pageId}/sections`             | List sections for a page           |
| GET    | `/api/pages/{pageId}/sections/{sectionId}` | Get a section                      |
| POST   | `/api/pages/{pageId}/sections`             | Create a section                   |
| PUT    | `/api/pages/{pageId}/sections/{sectionId}` | Update a section                   |
| DELETE | `/api/pages/{pageId}/sections/{sectionId}` | Delete a section                   |
| PUT    | `/api/pages/{pageId}/sections/reorder`     | Reorder sections                   |

> None of the Pages/Page Sections routes currently require auth — anyone can create, edit, or delete pages and sections. Consider protecting the write routes the same way Settings/NavLinks do.

#### Example: Create a page

```
POST /api/pages
Content-Type: application/json

{
  "title": "About Us",
  "slug": "about-us",
  "status": "draft",
  "seo_title": "About Kaina Fresh",
  "seo_description": "Learn more about Kaina Fresh."
}
```

```json
{
  "success": true,
  "message": "Page created successfully",
  "data": {
    "id": 2,
    "title": "About Us",
    "slug": "about-us",
    "status": "draft"
  }
}
```

#### Example: Create a page section

```
POST /api/pages/2/sections
Content-Type: application/json

{
  "type": "hero",
  "title": "About Us",
  "content": {
    "heading": "ABOUT US",
    "subheading": "Bridging Rwanda's fertile land with global markets."
  },
  "settings": { "alignment": "center" },
  "position": 0,
  "status": "active"
}
```

> `PUT .../sections/{id}` replaces `content`/`settings` wholesale — it does not deep-merge. Always send the full object back, not just the changed key.

#### Example: Reorder sections

```
PUT /api/pages/2/sections/reorder
Content-Type: application/json

{
  "sections": [
    { "id": 5, "position": 0 },
    { "id": 3, "position": 1 },
    { "id": 7, "position": 2 }
  ]
}
```

The backend verifies every submitted section belongs to the target page before applying positions, and performs the update inside a database transaction (rolled back on any failure).

### Settings

Single-row table holding site-wide configuration (contact info, social links, logo).

```
settings
├── id
├── site_title
├── site_logo
├── primary_email
├── secondary_email        (nullable)
├── other_email            (nullable)
├── facebook / instagram / tiktok / linkedin / youtube   (nullable)
├── address                (nullable)
├── primary_number         (nullable)
├── secondary_number       (nullable)
└── other_numbers          (nullable)
```

| Method | Endpoint                      | Description                                                           |
| ------ | ----------------------------- | --------------------------------------------------------------------- |
| GET    | `/api/settings`               | Get site settings                                                     |
| POST   | `/api/settings/create` 🔒     | Create/update settings (admin only)                                   |
| POST   | `/api/settings/uploadlogo` 🔒 | Upload/replace the site logo (multipart `site_logo` file, admin only) |

`POST /api/settings/create` upserts: if a settings row already exists it's updated instead of duplicated. Required fields: `site_title`, `primary_email`, `address`, `primary_number`.

### Navigation Links

```
navlinks
├── id
├── link_name    (unique)
├── link         (unique)
├── link_type    (default: 'main_nav')
├── created_at
└── updated_at
```

| Method | Endpoint                       | Description                                                            |
| ------ | ------------------------------ | ---------------------------------------------------------------------- |
| GET    | `/api/navlinks`                | List all nav links                                                     |
| GET    | `/api/navlinks/nav`            | List only navigation-facing links                                      |
| POST   | `/api/navlinks/create` 🔒      | Create a link (admin only) — requires `link`, `link_type`, `link_name` |
| PUT    | `/api/navlinks/update/{id}` 🔒 | Update a link (admin only)                                             |
| DELETE | `/api/navlinks/delete/{id}` 🔒 | Delete a link (admin only)                                             |

### Team

```
team
├── id
├── name
├── role
├── initials
├── phone_number   (nullable)
├── email          (nullable)
├── status         (default: 'active')
├── created_at
└── updated_at
```

| Method | Endpoint         | Description                                                                         |
| ------ | ---------------- | ----------------------------------------------------------------------------------- |
| GET    | `/api/team`      | List team members                                                                   |
| GET    | `/api/team/test` | Health check for this controller                                                    |
| POST   | `/api/team/new`  | Create a team member — requires `name`, `role`, `initials`, `phone_number`, `email` |

### Units

Measurement units used by products (e.g. kg, g, piece).

```
units
├── id
├── code      (unique)
├── name
├── symbol
├── created_at
└── updated_at
```

| Method | Endpoint          | Description    |
| ------ | ----------------- | -------------- |
| GET    | `/api/units`      | List all units |
| GET    | `/api/units/{id}` | Get a unit     |
| POST   | `/api/units`      | Create a unit  |
| PUT    | `/api/units/{id}` | Update a unit  |
| DELETE | `/api/units/{id}` | Delete a unit  |

#### Example: Create a unit

```json
{
  "code": "kg",
  "name": "Kilogram",
  "symbol": "kg"
}
```

Example seed values: `kg`/Kilogram, `g`/Gram, `mg`/Milligram, `lb`/Pound, `oz`/Ounce.

### Products

```
products
├── id
├── name
├── description      (nullable)
├── product_image     (nullable — file path)
├── unit_id           (FK → units.id, ON DELETE RESTRICT)
├── shelf_life         (days)
├── price              (decimal 12,2, default 0.00)
├── status             ('active' | 'inactive', default 'active')
├── created_at
└── updated_at
```

| Method | Endpoint             | Description                           |
| ------ | -------------------- | ------------------------------------- |
| GET    | `/api/products`      | List products (joined with unit info) |
| GET    | `/api/products/{id}` | Get a product (joined with unit info) |
| POST   | `/api/products`      | Create a product                      |
| PUT    | `/api/products/{id}` | Update a product                      |
| DELETE | `/api/products/{id}` | Delete a product                      |

Create/update accept `multipart/form-data` when uploading `product_image`, or a plain JSON body otherwise. Required on create: `name`, `unit_id`, `shelf_life`, `price` — `unit_id` must reference an existing unit. If validation fails after an image was uploaded, the uploaded file is deleted automatically. On delete, the product's image file is removed after the database row.

#### Example: Create a product

```
POST /api/products
Content-Type: application/json

{
  "name": "Fresh Tomatoes",
  "description": "Farm-grown tomatoes",
  "unit_id": 1,
  "shelf_life": 7,
  "price": 1500,
  "status": "active"
}
```

### Stocks

```
stocks
├── id
├── productid     (FK → products.id, ON DELETE RESTRICT)
├── variety        (nullable)
├── grade          (nullable)
├── quantity        (decimal 12,3, default 0.000)
├── farm_plot       (nullable)
├── harvest_date     (nullable)
├── pack_date        (nullable)
├── created_at
└── updated_at
```

| Method | Endpoint           | Description          |
| ------ | ------------------ | -------------------- |
| GET    | `/api/stocks`      | List stock entries   |
| GET    | `/api/stocks/{id}` | Get a stock entry    |
| POST   | `/api/stocks`      | Create a stock entry |
| PUT    | `/api/stocks/{id}` | Update a stock entry |
| DELETE | `/api/stocks/{id}` | Delete a stock entry |

> ⚠️ **Not yet implemented.** The `stocks` migration and the routes above exist, but there is no `StockController` or `Stock` model in `controllers/`/`models/` yet — calling these routes will currently fail. Follow the pattern in `ProductController`/`Product` (including the `productid` foreign-key existence check) when implementing.

## Customers Management

The `customers` module manages customer information for the IMS.

### Structure

```text
controllers/
└── ims/
    └── CustomerController.php

models/
└── ims/
    └── Customer.php

Customers Table
customers
├── id
├── first_name
├── last_name
├── phone
├── email
├── address
├── created_at
└── updated_at

API Routes
Method	Endpoint	Description
GET	/api/customers	List all customers
GET	/api/customers/{id}	Get a customer
POST	/api/customers	Create a customer
PUT	/api/customers/{id}	Update a customer
DELETE	/api/customers/{id}	Delete a customer

Create Customer
POST /api/customers
Content-Type: application/json

{
    "first_name": "Jean",
    "last_name": "Mugisha",
    "phone": "+250788123456",
    "email": "jean@example.com",
    "address": "Kigali, Rwanda"
}

Migration
Create the migration:

php migrations/MigrationRunner.php make create_customers_table

Run migration:

php migrations/MigrationRunner.php migrate

Check migration status:

php migrations/MigrationRunner.php status

Notes
first_name, last_name, and phone are required.
email and address are optional.
Customer model and controller are located inside the ims directories.
The module uses the existing base Model, BaseController, router, and migration system.
```

ChatGPT said:
Orders Module
The orders module manages customer orders within the IMS.

Orders Structure
orders
├── id
├── user_id
├── customer_id
├── order_date
├── status
├── total
├── order_source
├── created_at
└── updated_at

Relationships
users.id
│
└── orders.user_id

customers.id
│
└── orders.customer_id

user_id is required and references the users table.
customer_id is optional and references the customers table.
If a customer is deleted, customer_id is set to NULL.
Users and orders are soft-deleted: archiving a user deactivates the account and hides that user's orders, while retaining the customer profile and order history for referential integrity.
Order Source
Supported values:

ecommerce
externalorder

Default:

ecommerce

Order Status
The default order status is:

pending

Other statuses can be added later as the order workflow is defined.

Models and Controllers
The module uses the IMS structure:

models/
└── ims/
└── Order.php

controllers/
└── ims/
└── OrderController.php

The Order model provides order operations and retrieves related user and customer information.

The OrderController handles creating, reading, updating, and deleting orders.

API Routes
Method Endpoint Description
GET /api/orders List all orders
GET /api/orders/{id} Get a single order
POST /api/orders Create an order
PUT /api/orders/{id} Update an order
DELETE /api/orders/{id} Delete an order

Create Order
POST /api/orders

Example:

{
"user_id": 1,
"customer_id": 1,
"order_date": "2026-08-26 14:00:00",
"status": "pending",
"total": 30000,
"order_source": "ecommerce"
}

customer_id is optional:

{
"user_id": 1,
"total": 30000,
"order_source": "externalorder"
}

Example Response
{
"success": true,
"message": "Order created successfully",
"data": {
"id": 1,
"user_id": 1,
"customer_id": 1,
"order_date": "2026-08-26 14:00:00",
"status": "pending",
"total": "30000.00",
"order_source": "ecommerce"
}
}

Validation
When creating or updating an order:

user_id must reference an existing user.
customer_id must reference an existing customer when provided.
total must be a valid non-negative number.
order_source must be ecommerce or externalorder.
customer_id can be NULL for orders without a registered customer.
Migration
The migration is located in:

migrations/migrations/

Run pending migrations with:

php migrations/MigrationRunner.php migrate

Rollback the latest migration with:

php migrations/MigrationRunner.php rollback 1

# Order Items Module

The `order_items` module manages the products included in customer orders.

## Order Items Structure

```text
order_items
├── id
├── order_id
├── product_id
├── quantity
├── unit_price
├── subtotal
├── created_at
└── updated_at

Relationships
orders.id
    │
    └── order_items.order_id

products.id
    │
    └── order_items.product_id

Each order can contain multiple order items.
Each order item belongs to one order.
Each order item references one product.
Deleting an order also deletes its order items.
Products cannot be deleted while they are referenced by an order item.
Fields
Field	Description
id	Order item ID
order_id	ID of the order
product_id	ID of the product
quantity	Quantity ordered
unit_price	Product price at the time of the order
subtotal	quantity × unit_price
created_at	Creation date
updated_at	Last update date

API Routes
Method	Endpoint	Description
GET	/api/order-items	List all order items
GET	/api/order-items/{id}	Get an order item
GET	/api/orders/{orderId}/items	List items for an order
POST	/api/orders/{orderId}/items	Add an item to an order
PUT	/api/order-items/{id}	Update an order item
DELETE	/api/order-items/{id}	Delete an order item

Create Order Item
POST /api/orders/{orderId}/items
Content-Type: application/json

Example:

{
    "product_id": 2,
    "quantity": 10
}

The backend automatically gets the product price and calculates the subtotal.

Example:

quantity   = 10
unit_price = 30000
subtotal   = 300000

unit_price and subtotal should not be supplied by the frontend.

Example Response
{
    "success": true,
    "message": "Order item created successfully",
    "data": {
        "id": 1,
        "order_id": 1,
        "product_id": 2,
        "quantity": "10.000",
        "unit_price": "30000.00",
        "subtotal": "300000.00",
        "product_name": "Avocado",
        "unit_code": "kg",
        "unit_name": "Kilogram",
        "unit_symbol": "kg"
    }
}

Update Order Item
PUT /api/order-items/{id}
Content-Type: application/json

Example:

{
    "product_id": 2,
    "quantity": 15
}

The backend recalculates:

unit_price
subtotal

when the item is updated.

Delete Order Item
DELETE /api/order-items/{id}

Deleting an order item removes it from the order.

Migration
Create the migration:

php migrations/MigrationRunner.php make create_order_items_table

Run migrations:

php migrations/MigrationRunner.php migrate

Check migration status:

php migrations/MigrationRunner.php status

Module Location
The module follows the IMS structure:

controllers/
└── ims/
    └── OrderItemController.php

models/
└── ims/
    └── OrderItem.php

migrations/
└── migrations/
    └── *_create_order_items_table.php

Order Structure
Orders and order items work together:

Order
│
├── customer
├── order_date
├── status
├── order_source
├── total
│
└── Order Items
    ├── Product
    ├── Quantity
    ├── Unit Price
    └── Subtotal

The order total should be calculated from the order items:

orders.total = SUM(order_items.subtotal)
```

### HR — Departments

Company departments that employees belong to, along with their head-of-department contact info.

```
departments
├── id
├── name               (required)
├── dept_code          (auto-generated, unique, immutable — see below)
├── HOD_name            (nullable)
├── HOD_email           (nullable, validated)
├── Dep_description     (nullable)
├── created_at
└── updated_at
```

| Method | Endpoint                   | Description         |
| ------ | -------------------------- | ------------------- |
| GET    | `/api/departments`         | List departments    |
| GET    | `/api/departments/{id}` 🔒 | Get a department    |
| POST   | `/api/departments`         | Create a department |
| PUT    | `/api/departments/{id}` 🔒 | Update a department |
| DELETE | `/api/departments/{id}` 🔒 | Delete a department |

> `GET /api/departments` and `POST /api/departments` currently have `'auth'` removed in `routes/api.php`. Put it back on `POST` before going to production.

Files: [controllers/HR/DepartmentController.php](controllers/HR/DepartmentController.php), [models/HR/Department.php](models/HR/Department.php), migrations `*_create_departments_table.php` and `*_add_details_to_departments_table.php`.

#### `dept_code` generation

The client never sets `dept_code` — it's generated server-side on create and can't be changed afterwards (a `PUT` silently drops `dept_code` if sent). Format: `KF-D` + the uppercase initial of each word in `name` + a random zero-padded 3-digit number, retried until unique:

```
"IT Department"      → KF-DID-482
"Human Resources"     → KF-DHR-832
"Finance"              → KF-DF-291
```

> The `dept_code`/`HOD_name`/`HOD_email`/`Dep_description` columns were added in a later migration (`*_add_details_to_departments_table.php`) as nullable, so departments created before it exist with `dept_code: null`. Only rows created after the migration get an auto-generated code.

#### Example: Create a department

```
POST /api/departments
Content-Type: application/json

{
  "name": "Human Resources",
  "HOD_name": "Grace Uwase",
  "HOD_email": "grace@kainafresh.com",
  "Dep_description": "Handles hiring, payroll, and employee welfare"
}
```

```json
{
  "success": true,
  "message": "Department created successfully",
  "data": {
    "id": 4,
    "name": "Human Resources",
    "created_at": "2026-09-17 16:51:50",
    "updated_at": "2026-09-17 16:51:50",
    "dept_code": "KF-DHR-832",
    "HOD_name": "Grace Uwase",
    "HOD_email": "grace@kainafresh.com",
    "Dep_description": "Handles hiring, payroll, and employee welfare"
  }
}
```

`HOD_name`, `HOD_email`, and `Dep_description` are all optional on create. `PUT` accepts a partial body — only the fields sent are changed, `dept_code` is always ignored.

Accepts JSON or form-data. Responses: `201` created, `422` missing `name`, invalid ID, invalid `HOD_email`, or an empty update body; `404` department not found. Duplicate names are not blocked; `dept_code` is enforced unique at the database level.

### HR — Employee Profiles

Employee records: personal details, employment, emergency contact, probation, contracts and termination.

```
employee_profiles
├── id
│   ── Personal ──
├── fullname                 (required)
├── emp_number               (required, unique)
├── dob                      (nullable, date)
├── gender                   (nullable)
├── nid                      (nullable, unique — national ID)
├── phone                    (nullable)
├── email                    (nullable)
├── address                  (nullable)
│   ── Employment ──
├── dept_id                  (nullable → departments.id)
├── job_title                (nullable)
├── date_hired               (nullable, date)
├── employment_type          (nullable)
├── supervisor               (nullable)
├── status                   (default: 'active')
│   ── Emergency contact ──
├── emergency_person_name    (nullable)
├── emergency_relationship   (nullable)
├── emergency_phone_number   (nullable)
│   ── Probation ──
├── probation_end_date       (nullable, date)
├── probation_status         (nullable)
├── probation_notes          (nullable)
│   ── Documents / contracts ──
├── appointment_letter_ref   (nullable)
├── contract_ref             (nullable)
├── contract_status          (active, expiring_soon, expired, renewed)
├── contract_end_date        (nullable, date)
│   ── Termination ──
├── termination_date         (nullable, date)
├── termination_reason       (nullable)
├── created_at
└── updated_at
```

`dept_id` has no database foreign key (the employee migration runs before the departments one); the controller checks the department exists instead.

| Method | Endpoint                 | Description                             |
| ------ | ------------------------ | --------------------------------------- |
| GET    | `/api/employees` 🔒      | List employees (with `department_name`) |
| GET    | `/api/employees/{id}` 🔒 | Get an employee                         |
| POST   | `/api/employees` 🔒      | Create an employee                      |
| POST   | `/api/employees/import` 🔒 | Import up to 500 employees (admin only; `dry_run` checks without saving; missing departments are created) |
| PUT    | `/api/employees/{id}` 🔒 | Update an employee (partial)            |
| DELETE | `/api/employees/{id}` 🔒 | Delete an employee                      |

All routes require auth because the table holds personal data. There is no role check yet — any logged-in user has access.

Files: [controllers/HR/EmployeeProfileController.php](controllers/HR/EmployeeProfileController.php), [models/HR/EmployeeProfile.php](models/HR/EmployeeProfile.php), migration `*_create_employee_profiles_table.php`.

#### List filters

An empty `email` on create, or sent empty on update, is filled with `first.last@kainafresh.rw`, with a number added when it is already used. This does not create a mailbox. Run the `20261225001000` migration first.

`GET /api/employees` accepts optional query parameters, which can be combined:

| Param             | Example                     | Matches                                    |
| ----------------- | --------------------------- | ------------------------------------------ |
| `status`          | `?status=active`            | Exact status                               |
| `dept_id`         | `?dept_id=1`                | Department                                 |
| `employment_type` | `?employment_type=contract` | Exact employment type                      |
| `search`          | `?search=EMP-001`           | `fullname`, `emp_number`, `phone`, `email` |

#### Allowed values

Case-insensitive; stored in lowercase.

| Field              | Values                                                       |
| ------------------ | ------------------------------------------------------------ |
| `gender`           | `male`, `female`, `other`                                    |
| `employment_type`  | `full_time`, `part_time`, `contract`, `internship`, `casual` |
| `status`           | `active`, `inactive`, `on_leave`, `suspended`, `terminated`  |
| `probation_status` | `on_probation`, `confirmed`, `extended`, `failed`            |

#### Example: Create an employee

```
POST /api/employees
Authorization: Bearer <token>
Content-Type: application/json

{
  "fullname": "Jean Mugisha",
  "emp_number": "EMP-001",
  "nid": "1199080000000001",
  "gender": "male",
  "phone": "+250788123456",
  "email": "jean@example.com",
  "dept_id": 1,
  "job_title": "Developer",
  "date_hired": "2026-09-01",
  "employment_type": "full_time",
  "probation_status": "on_probation",
  "probation_end_date": "2026-12-01"
}
```

The response returns the full saved record, including `department_name`:

```json
{
  "success": true,
  "message": "Employee created successfully",
  "data": {
    "id": 1,
    "fullname": "Jean Mugisha",
    "emp_number": "EMP-001",
    "dept_id": 1,
    "status": "active",
    "department_name": "IT Department"
  }
}
```

#### Example: Update an employee

Only the fields sent are changed. Sending `""` clears a nullable field.

```
PUT /api/employees/1
Authorization: Bearer <token>
Content-Type: application/json

{
  "status": "terminated",
  "termination_date": "2026-09-14",
  "termination_reason": "End of contract"
}
```

> Send `PUT` bodies as JSON — PHP does not parse `multipart/form-data` on `PUT`. `POST` accepts JSON or form-data.

#### Validation

| Status | When                                                                                                                                                                |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `201`  | Employee created                                                                                                                                                    |
| `401`  | Missing or invalid token                                                                                                                                            |
| `404`  | Employee not found                                                                                                                                                  |
| `409`  | `emp_number` or `nid` already used by another employee                                                                                                              |
| `422`  | Missing `fullname`/`emp_number`, empty body on update, invalid email, date not `YYYY-MM-DD`, value not in the allowed list, or `dept_id` not an existing department |

Validated date fields: `dob`, `date_hired`, `probation_end_date`, `contract_end_date`, `termination_date`.

### HR — Trainings

Employee training records: course details, dates, cost, certification, and skills gained.

```
trainings
├── id
├── emp_id             (required → employee_profiles.id, no DB-level FK)
├── training_name      (required)
├── training_type      (required)
├── start_date         (required, date)
├── end_date           (required, date)
├── duration_days      (required)
├── cost                (required, decimal 10,2)
├── certification_ref    (nullable)
├── skills_gained         (nullable)
├── status                (default: 'active')
├── notes                 (nullable)
├── created_at
└── updated_at
```

| Method | Endpoint                        | Description                                        |
| ------ | -------------------------------- | --------------------------------------------------- |
| POST   | `/api/trainings` 🔒               | Create a training record                             |
| GET    | `/api/trainings` 🔒               | List trainings (joined with employee `fullname`)     |
| GET    | `/api/trainings/{id}` 🔒          | Get a training (joined with employee `fullname`)     |
| PUT    | `/api/trainings/{id}` 🔒          | Update a training record                             |
| DELETE | `/api/trainings/{id}` 🔒          | Delete a training record — admin/sales_manager/hr_manager only |

All routes require auth. `emp_id` must reference an existing employee (checked against `EmployeeProfile::findById()`, not a database foreign key).

Files: [controllers/HR/TrainingController.php](controllers/HR/TrainingController.php), [models/HR/Training.php](models/HR/Training.php), migration `*_create_trainings_table.php`.

> Despite the feature being called "Trainings", the controller class is `TrainingController` and the model class is `Training` (singular, no "s"). This backend's autoloader resolves classes by filename, so the files must be named `TrainingController.php` and `Training.php` exactly — an earlier `TrainingsController.php` / `Trainings.php` naming mismatch broke every endpoint on this resource until it was renamed.

#### Example: Create a training record

```
POST /api/trainings
Authorization: Bearer <token>
Content-Type: application/json

{
  "emp_id": 2,
  "training_name": "Food Safety 101",
  "training_type": "compliance",
  "start_date": "2026-10-01",
  "end_date": "2026-10-03",
  "duration_days": 3,
  "cost": 50000,
  "certification_ref": "CERT-001",
  "skills_gained": "HACCP basics",
  "status": "scheduled",
  "notes": "first cohort"
}
```

```json
{
  "message": "Training created successfully",
  "data": 1
}
```

> Unlike most other modules, this controller's responses don't use a `success` boolean, and create returns only the new insert ID in `data` (not the saved record) — errors use an `error` key instead of `message`. `GET` list/show responses do return the full row, including the joined `fullname`.

#### Validation

| Status | When                                                                                  |
| ------ | -------------------------------------------------------------------------------------- |
| `201`  | Training created                                                                        |
| `400`  | Missing/empty required field on create or update                                        |
| `401`  | Missing or invalid auth token                                                            |
| `403`  | Delete attempted by a role other than `admin`, `sales_manager`, or `hr_manager`          |
| `404`  | Training not found, or `emp_id` does not match an existing employee                      |
| `500`  | Database insert/update/delete failed                                                     |

Required on create/update: `emp_id`, `training_name`, `training_type`, `start_date`, `end_date`, `duration_days`, `cost`, `status`.

### HR — Incidents

Workplace incident reports: what happened, who it involved, where, and how severe.

```
incident
├── id
├── emp_id             (required → employee_profiles.id, no DB-level FK)
├── incident_date       (required, date)
├── incident_type       (required)
├── duration_days        (nullable)
├── severity              (required)
├── description           (required)
├── location              (nullable)
├── reported_by           (set automatically from the authenticated user, no DB-level FK → users.id)
├── created_at
└── updated_at
```

| Method | Endpoint                  | Description                                                |
| ------ | -------------------------- | ------------------------------------------------------------ |
| POST   | `/api/incidents` 🔒        | Create an incident report                                     |
| GET    | `/api/incidents` 🔒        | List incidents (joined with employee & reporter names)        |
| GET    | `/api/incidents/{id}` 🔒   | Get an incident (joined with employee & reporter names)       |
| PUT    | `/api/incidents/{id}` 🔒   | Update an incident (partial)                                   |
| DELETE | `/api/incidents/{id}` 🔒   | Delete an incident — admin/sales_manager/hr_manager only       |

All routes require auth. `emp_id` must reference an existing employee (checked against `EmployeeProfile::findById()`, not a database foreign key). `reported_by` is always taken from the authenticated user's token — the field is silently ignored if sent by the client on create, and stripped entirely on update, so nobody can attribute a report to someone else.

Files: [controllers/HR/IncidentController.php](controllers/HR/IncidentController.php), [models/HR/Incident.php](models/HR/Incident.php), migration `*_create_incident_table.php`.

> As committed, this module had three bugs fixed before it worked: the migration's `down()` dropped a table named `incident_table`, which doesn't exist (the table is `incident`) — rollback would silently no-op and leave the real table behind. The model's `$fillable` array used bare, unquoted words (`emp_id` instead of `'emp_id'`), which PHP parses as constants — a fatal `Undefined constant` error on PHP 8. And the model's hand-written `createIncident`/`updateincident` queries referenced a `name` column that doesn't exist anywhere in this table. The model now relies on the shared `Model::create()`/`update()`/`delete()`/`find()` (same pattern as `Product`/`Unit`) instead of hand-rolled SQL, plus two custom joined-read methods.

#### Example: Create an incident report

```
POST /api/incidents
Authorization: Bearer <token>
Content-Type: application/json

{
  "emp_id": 2,
  "incident_date": "2026-09-17",
  "incident_type": "safety",
  "severity": "medium",
  "description": "Slipped near the packing area",
  "location": "Warehouse B",
  "duration_days": 1
}
```

```json
{
  "success": true,
  "message": "Incident created successfully",
  "data": {
    "id": 1,
    "emp_id": 2,
    "incident_date": "2026-09-17",
    "incident_type": "safety",
    "duration_days": 1,
    "severity": "medium",
    "description": "Slipped near the packing area",
    "location": "Warehouse B",
    "reported_by": 6,
    "employee_name": "Alice Iradukunda",
    "reported_by_name": "Training Tester"
  }
}
```

#### Validation

| Status | When                                                                                     |
| ------ | ------------------------------------------------------------------------------------------ |
| `201`  | Incident created                                                                            |
| `401`  | Missing or invalid auth token                                                                |
| `403`  | Delete attempted by a role other than `admin`, `sales_manager`, or `hr_manager`              |
| `404`  | Incident not found, or `emp_id` does not match an existing employee                          |
| `422`  | Missing `emp_id`/`incident_date`/`incident_type`/`severity`/`description`, or empty update body |
| `500`  | Database insert/update/delete failed                                                         |

Required on create: `emp_id`, `incident_date`, `incident_type`, `severity`, `description`. `location` and `duration_days` are optional. `PUT` accepts a partial body — only the fields sent are changed.

### Farm Management

Each resource below has authenticated `GET {base}`, `GET {base}/{id}`, `POST {base}`, `PUT {base}/{id}`, and `DELETE {base}/{id}` endpoints. Create and update bodies accept the fields defined by the corresponding farm model; relationship IDs are checked against their related records.

| Resource | Endpoint base |
| -------- | ------------- |
| Farms | `/api/farms` |
| Crop zones | `/api/crop-zones` |
| Water resources | `/api/water-resources` |
| Water treatments (no `GET {base}/{id}`; the first one can be sent as `treatment` when creating a water resource) | `/api/water-treatments` |
| Crop plans | `/api/crop-plans` |
| Harvest records | `/api/harvests` |
| Harvest feedback and recalls | `/api/harvest-feedback` |
| Farm inputs | `/api/farm-inputs` |
| Input usage | `/api/farm-input-usage` |
| Pest records | `/api/farm-pests` |
| Pest treatments | `/api/farm-pest-treatments` |
| Pest evaluations | `/api/farm-pest-evaluations` |
| Farm equipment | `/api/farm-equipment` |
| Equipment maintenance | `/api/farm-equipment-maintenances` |
| Farm budgets | `/api/farm-budgets` |
| Farm expenses | `/api/farm-expenses` |
| Farm revenues | `/api/farm-revenues` |
| Farm customers | `/api/farm-customers` |
| Farm risk assessments | `/api/farm-risk-assessments` |

Equipment and maintenance records must use the selected farm; maintenance must reference equipment belonging to that same farm. Equipment with maintenance history cannot be moved between farms or deleted. The equipment inventory includes an `equipment_type` field; run its pending migration before deploying the page.

Pest reports must link a crop zone and crop plan belonging to the selected farm. Recording a treatment consumes the selected input quantity from farm stock and creates a linked input-usage ledger record; the dosage unit must match the input unit. Run pending migrations before deploying these changes. Stock-linked treatment and usage records cannot be edited or deleted; correct inventory through a stock adjustment.

Farm finance budgets, expenses, and revenues are farm-scoped and require an existing farm. Non-emergency expenses must link a budget for the same farm and year, and spending cannot exceed the remaining allocation for that expense category. Emergency expenses are unbudgeted and require a reason. Labor expenses must identify either a registered employee or a non-employee worker; employee monthly base salary is stored on the employee profile and snapshotted as a reference on the expense. Revenue totals are calculated by the API from quantity sold and unit price, and an optional harvest must belong to the selected farm. Revenue records may reference a registered customer or a separate farm customer; new farm customers can be created with a revenue record in the same database transaction. Farm customers are scoped to their farm and cannot be moved or deleted while linked revenue records exist. Run the farm finance, salary/labor, emergency tracking, and farm customer migrations in timestamp order before using this workflow.

All farm management endpoints require the `admin` or `farm_manager` role. Public sign-up always creates a `customer`.

Input batches: a batch number belongs to an input type and is unique within it. `GET /api/input-batches` lists them with the details of their latest receipt. `POST /api/farm-inputs/receipts` requires `input_type` and either `input_batch_id` (an existing batch, which can be received many times) or `batch_code` (registers a new one). Input usage accepts an optional `input_batch_id`; without it, stock is taken from the earliest expiry.

For the `Organic manure/compost` type, a receipt can also carry `compost` until the batch has its details: `start_date`, `end_date`, `pile_length`, `pile_width`, `pile_height` (metres), `feedstocks` (`{material, quantity_kg}`), `logs` (`{log_date, temperature, moisture, turned}`), `harvested_at`, `harvest_quality`, `application_date`, `harvest_notes`, and `notes`. Leave `compost` out for compost that was bought. When it is sent, only `harvested_at` is required. The received quantity is the harvest quantity. Piles still composting can be started and logged first with `/api/compost-batches` and `/api/compost-batches/{id}/logs`, then received with their `input_batch_id`. Run the `20261225000600` to `20261225000800` migrations first.

Harvests: a crop whose plan or any harvest has the status `harvested` (or `completed`) cannot be harvested again; use the status `partially harvested` while more picking is expected. When `harvest_date` differs from the crop plan's projected `harvest_date`, `harvest_reason` is required.

Farm customers have a buyer category: `buyer_market` (`Local` or `Export`) and `buyer_type` (`Wholesale` or `Retail`), both required on create. New customer sales require `delivery_vehicle_plate`, `delivery_driver_name`, `delivery_driver_id`, `delivery_destination`, `delivery_date`, and `delivery_time`. A sale is pending delivery until `POST /api/farm-revenues/{id}/delivery-note` attaches a `delivery_note` file (multipart; PDF, JPEG, PNG, or WebP, 5 MB maximum), which sets `delivered_at`.

Customers can confirm a delivery themselves. `POST /api/farm-revenues/{id}/delivery-link` takes `channel` (`email` with optional `email`, or `whatsapp` with optional `phone`) and creates a private link that is valid for 30 days. Email is sent with the configured SMTP account; WhatsApp returns a `whatsapp_url` that opens the message ready to send. The public `GET` and `POST /api/delivery-confirmations/{token}` endpoints show the delivery and confirm it (`received_by`, optional `notes`). Confirming creates a delivery note PDF and marks the sale as delivered. Set `FRONTEND_URL` so the links open the right site, and run the `20261225000500` migration first.

Harvest feedback needs `harvest_id`, `feedback_date`, and `feedback`; `farm_revenue_id` optionally identifies the customer by their sale. An optional `recall` object (`variety`, `delivery_date`, `delivery_time`, `reason`, `recalled_quantity`, `action_taken`) requires `farm_revenue_id`, and recalls cannot exceed the quantity that customer bought. A recall returns its quantity to `/api/stocks` as a separate faulty batch (`harvest_recall_id` is set), which can only be changed through the recall and is removed with it. `replaced_quantity` (required, from zero up to `recalled_quantity`) says how much was replaced: it is taken from the harvest's good stock and leaves revenue unchanged. The rest is refunded or credited and reduces the sale's revenue: farm revenues return `recalled_quantity`, `replaced_quantity`, `refund_amount`, and `net_amount`, while `total_amount` stays the original invoice value. Disposed faulty stock is written off with `POST /api/stocks/{id}/write-offs` (`quantity`, `write_off_date`, `disposal_method`: `Destroyed`, `Composted`, `Animal feed` or `Other`, and `reason`) and listed by `GET /api/stock-write-offs`. Write-offs never change revenue and cannot be deleted; a recall cannot be removed or reduced below its written-off quantity. Run the `20261225` migrations before deploying these changes.

Farm risk assessments must reference an existing farm. The API calculates the risk score from likelihood × severity and derives the ranking (Low, Medium, High, or Critical); callers cannot override the calculated values. Review dates are optional. Run the risk assessment migration before deploying the module.

### Employee motivation

`POST /api/performance/create` and `PUT /api/performance/update/{id}` accept an optional `motivation_type` (admin only): `Certificate`, `Money prize`, or `Certificate and money prize`; an empty value removes it. A prize needs `prize_amount` (RWF); a certificate needs `certificate_title` and `certificate_ceo_name`. `GET /api/performance/{id}/certificate` returns the certificate as a PDF with the logo from the settings, which needs the PHP `gd` extension. Run the `20261225000900` migration first.

### Reminders (admin only)

`GET` and `PUT /api/reminder-settings` hold which upcoming dates send a reminder, how many days before, by email or phone, and who receives them. `POST /api/reminder-settings/test` (`recipient`) sends a test, and `POST /api/reminder-settings/send` sends what is due now. Each reminder goes to each recipient once, and again if the date changes. The `Daily email reminders` GitHub workflow (`.github/workflows/daily-reminders.yml`) runs `cron/send_reminders.php` on the server every day at 06:47 Kigali time, using the same SSH secrets and variables as the deploy workflow. It must be on the default branch to run on schedule; it can also be started by hand from the Actions tab. If a message fails, the run fails and the next run tries again if the date has not passed.

Email uses the configured SMTP account. Text messages use [Pindo](https://pindo.io): set `SMS_API_TOKEN` and `SMS_SENDER` (a sender name approved by Pindo) in `.env`. To use another service, change `services/SmsSender.php`. To add a reminder for a new date, add it to `REMINDERS` in `services/ReminderService.php`.

## Database Import Notes

If the schema has changed upstream, drop all existing tables in your local database and import the current SQL dump from the `db/` folder rather than trying to reconcile migrations manually.

## Troubleshooting

- `migrations/migrations/` must be writable by the PHP process when generating new migrations.
- The migration runner creates its own `migrations` tracking table in the configured database.
- Changed DB credentials in `.env`? Restart the dev server — env vars are read at process start.
- `.env` key names must match exactly what `config/database.php` reads (`DB_NAME`, `DB_USER`) — see [Configuration](#configuration).
