import { convartToVector } from "./vector.js";
import pgvector from "pgvector";
import ollama from "ollama";
import { pool } from "./db.js";
import readline from "readline";

import { GoogleGenerativeAI } from "@google/generative-ai";
import dotenv from "dotenv";

dotenv.config();
const genAI = new GoogleGenerativeAI(process.env.API_KEY);

// convartToVector();

const getSqlVectorSymanticSearch = async (query) => {
  const queryEmbeddingResponse = await ollama.embed({
    model: "mxbai-embed-large",
    input: query,
  });

  const queryEmbedding = queryEmbeddingResponse.embeddings[0];

  const { rows } = await pool.query(
    `
    SELECT 
        sql_txt,
        1 - (embedding <=> $1) AS similarity
    FROM sql_embeddings
    -- WHERE 1 - (embedding <=> $1) > 0.50
    ORDER BY embedding <=> $1
    LIMIT 5;
  `,
    [pgvector.toSql(queryEmbedding)],
  );
  return rows;
};

const startChat = async (userQuery) => {
  const vectorDbResult = await getSqlVectorSymanticSearch(userQuery);
  console.log(vectorDbResult);

  //   now will send the result text to the LLM to get the final result

  const response = await ollama.chat({
    model: "gemma4:e2b",
    messages: [
      {
        role: "system",
        content: `You are a Senior Architect. Use the following Database SQL codes to answer user questions.
        If the user asks for a query, provide optimized SQL based ONLY on this schema. and give optimize sql query. do not need any **Explanation:** just the sql code
        SQL CODS:\n${vectorDbResult.map((item) => item.sql_txt).join(" ")}`,
      },
      {
        role: "user",
        content: userQuery,
      },
    ],
    stream: true,
  });

  for await (const part of response) {
    process.stdout.write(part.message.content);
  }
};

// 3. Main Chat Function
// async function startChat() {
//   const rl = readline.createInterface({
//     input: process.stdin,
//     output: process.stdout,
//   });

//   console.log(
//     "\x1b[32m%s\x1b[0m",
//     "LLM Wiki is Live. Ask about your DB (or type 'exit')...",
//   );

//   const askQuestion = () => {
//     rl.question("\x1b[36mUser: \x1b[0m", async (input) => {
//       if (input.toLowerCase() === "exit") return rl.close();

//       const vectorDbResult = await getSqlVectorSymanticSearch(input);
//       console.log(vectorDbResult);

//       const model = genAI.getGenerativeModel({
//         model: "gemini-2.5-flash", // Use 1.5 Pro for very large schemas
//         systemInstruction: `You are a Senior Architect. Use the following Database SQL codes to answer user questions. 
//         If the user asks for a query, provide optimized SQL based ONLY on this schema. and give optimize sql query. do not need any **Explanation:** just the sql code
//         SQL CODS:\n${vectorDbResult.map((item) => item.sql_txt).join(" ")}`,
//       });

//       const chat = model.startChat();


//       try {
//         const result = await chat.sendMessage(input);
//         const response = await result.response;
//         console.log("\x1b[35mAI:\x1b[0m", response.text(), "\n");
//       } catch (err) {
//         console.error("Error:", err.message);
//       }
//       askQuestion();
//     });
//   };

//   askQuestion();
// }

startChat("Find Clients Who Purchased Every Service");
// getSqlQuery("I want to see which lead is present in which pipline ?");
