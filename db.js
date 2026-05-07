import { Pool } from "pg";

export const pool = new Pool({
  user: "postgres",
  password: "yourpassword",
  host: "localhost",
  port: 5433,
  database: "mydb",
});