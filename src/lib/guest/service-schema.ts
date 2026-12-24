/** Zod šema zahtjeva gosta (server i testovi); odvojena da zod ne ulazi u JavaScript menija gosta (F198, AS-119). */
import { z } from "zod";
import { SERVICE_KINDS } from "@/lib/guest/service";

export const serviceRequestSchema = z.object({
  token: z.string().min(22).max(200),
  deviceToken: z.string().min(8).max(200),
  kind: z.enum(SERVICE_KINDS),
});
