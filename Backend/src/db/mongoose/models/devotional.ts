import { Schema, model, Document } from "mongoose";

export interface IDevotional extends Document {
  title: string;
  content: string;
  createdAt: Date;
  updatedAt: Date;
}

// @ts-ignore
const devotionalSchema = new Schema({
  title: { type: String, required: true },
  content: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

// @ts-ignore
const Devotional = model("Devotional", devotionalSchema);

export default Devotional;
