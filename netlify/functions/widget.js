import { businesses } from "../../lib/businesses.generated.js";
import { chatPage } from "../../lib/widget.js";

export default async (req, context) => chatPage(context.params.id, businesses);

export const config = { path: "/chat/:id" };
