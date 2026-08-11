import {
  GetSecretValueCommand,
  SecretsManagerClient,
} from "@aws-sdk/client-secrets-manager";

import { databaseUrlFromSecret } from "./secret.js";

export interface SecretLoaderOptions {
  secretArn: string;
  client?: Pick<SecretsManagerClient, "send">;
}

export async function loadDatabaseUrl({
  secretArn,
  client = new SecretsManagerClient({}),
}: SecretLoaderOptions) {
  const result = await client.send(
    new GetSecretValueCommand({ SecretId: secretArn }),
  );
  if (!result.SecretString) throw new Error("Database secret has no string value");
  let value: unknown;
  try {
    value = JSON.parse(result.SecretString);
  } catch {
    throw new Error("Database secret is not valid JSON");
  }
  return databaseUrlFromSecret(value);
}
