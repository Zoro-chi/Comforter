import { Schema, model, Document } from "mongoose";

export interface IPrayerRequest extends Document {
  userId: Schema.Types.ObjectId;
  request: string;
  createdAt: Date;
}

// @ts-ignore
const prayerRequestSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  request: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
});

// @ts-ignore
const PrayerReq = model("Prayer", prayerRequestSchema);

export default PrayerReq;
