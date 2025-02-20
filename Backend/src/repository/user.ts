import User, { IUser } from '../db/mongoose/models/user';

class UserRepository {
  async createUser(userData: Partial<IUser>): Promise<IUser> {
    const user = new User(userData);
    return user.save();
  }

  async findUserById(userId: string): Promise<IUser | null> {
    return User.findById(userId).exec();
  }

  async findUserByEmail(email: string): Promise<IUser | null> {
    return User.findOne({ email }).exec();
  }

  async updateUser(userId: string, updateData: Partial<IUser>): Promise<IUser | null> {
    return User.findByIdAndUpdate(userId, updateData, { new: true }).exec();
  }

  async deleteUser(userId: string): Promise<IUser | null> {
    return User.findByIdAndDelete(userId).exec();
  }
}

export default new UserRepository();