import { handle } from "hono/aws-lambda";

import { createLazyRuntime } from "./runtime.js";

export const handler = handle(createLazyRuntime());
