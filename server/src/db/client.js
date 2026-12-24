import { PrismaClient } from "@prisma/client";

let client;

export function getDb() {
  // Базаи умумӣ дур аст: ҳар дархост то 0,4 сония, сабти ном дар як транзаксия даҳ дархост дорад.
  client ??= new PrismaClient({
    transactionOptions: { maxWait: 10_000, timeout: 20_000 },
  });
  return client;
}

export async function disconnectDb() {
  if (client) await client.$disconnect();
  client = undefined;
}
