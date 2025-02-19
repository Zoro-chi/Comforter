import { Schema, model, Document } from 'mongoose';

export interface IDevotional extends Document {
  title: string;
  content: string;
  createdAt: Date;
  updatedAt: Date;
}

const devotionalSchema = new Schema<IDevotional>({
  title: { type: String, required: true },
  content: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

const Devotional = model<IDevotional>('Devotional', devotionalSchema);

export default Devotional;