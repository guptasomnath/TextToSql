import fs from "fs";
import readline from "readline/promises";
import ollama from "ollama";
import pgvector from "pgvector";
import { pool } from "./db.js";


export const convartToVector = () => {
  // we only convart CREATE TABLE and ALTER TABLE in vector

  return new Promise(async (resolve, reject) => {
    const readLine = await readline.createInterface({
      input: fs.createReadStream("./raw_sources/1_init.sql"),
      crlfDelay: Infinity,
    });

    let completeSqlLine = "";
    let insideTable = false;

    const sqls = [];

    readLine.on("line", (line) => {
      readLine.pause();
      if (line.startsWith("CREATE TABLE") || line.startsWith("ALTER TABLE")) {
        insideTable = true;
      }

      if (insideTable == true) {
        completeSqlLine += line;

        if (line.endsWith(";")) {
          insideTable = false;
          sqls.push(completeSqlLine);
          completeSqlLine = "";
        }
      }

      readLine.resume();
    });

    readLine.on("close", async () => {
      // we will convart it vector and store in vector database
      for (let i = 0; i < sqls.length; i++) {
        const vectorEmbeddings = await ollama.embed({
          model: "mxbai-embed-large",
          input: sqls[i],
        });

        await pool.query(
          "INSERT INTO sql_embeddings (sql_txt, embedding) VALUES ($1, $2)",
          [sqls[i], pgvector.toSql(vectorEmbeddings.embeddings[0])],
        );
      }

      console.log("Vector Embeddings completed and stored in the databse")
    });
  });
};
