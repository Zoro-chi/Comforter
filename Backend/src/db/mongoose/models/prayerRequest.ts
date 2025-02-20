import { Schema, model, Document } from 'mongoose';

export interface IPrayerRequest extends Document {
  userId: Schema.Types.ObjectId;
  request: string;
  createdAt: Date;
}

const prayerRequestSchema = new Schema<IPrayerRequest>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  request: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
});

const PrayerReq = model<IPrayerRequest>('Prayer', prayerRequestSchema);

export default PrayerReq