import { Schema, model, Document } from 'mongoose';

export interface IScripture extends Document {
  book: string;
  chapter: number;
  verse: number;
  text: string;
}

const scriptureSchema = new Schema<IScripture>({
  book: { type: String, required: true },
  chapter: { type: Number, required: true },
  verse: { type: Number, required: true },
  text: { type: String, required: true },
});

const Scripture = model<IScripture>('Scripture', scriptureSchema);

export default Scripture;