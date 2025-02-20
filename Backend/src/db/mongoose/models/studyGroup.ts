import { Schema, model, Document } from 'mongoose';

export interface IStudyGroup extends Document {
  name: string;
  description: string;
  members: Schema.Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const studyGroupSchema = new Schema<IStudyGroup>({
  name: { type: String, required: true },
  description: { type: String, required: true },
  members: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

const StudyGroup = model<IStudyGroup>('StudyGroup', studyGroupSchema);

export default StudyGroup;