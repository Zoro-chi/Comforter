import { Schema, model, Document } from "mongoose";

export interface IScripture extends Document {
  book: string;
  chapter: number;
  verse: number;
  text: string;
}

// @ts-ignore
const scriptureSchema = new Schema({
  book: { type: String, required: true },
  chapter: { type: Number, required: true },
  verse: { type: Number, required: true },
  text: { type: String, required: true },
});

// @ts-ignore
const Scripture = model("Scripture", scriptureSchema);

export default Scripture;
