import UserRepository from '../repository/user';
import { UserRegisterDTO, UserLoginDTO } from '../dto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { ValidationError, AuthorizeError } from '../utils/error/errors';

const registerUser = async (userRegisterDTO: UserRegisterDTO) => {
  const { username, email, password } = userRegisterDTO;
  const hashedPassword = await bcrypt.hash(password, 10);
  const user = await UserRepository.createUser({ username, email, password: hashedPassword });
  return { status: 201, data: user };
};

const loginUser = async (userLoginDTO: UserLoginDTO) => {
  const { email, password } = userLoginDTO;
  const user = await UserRepository.findUserByEmail(email);
  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw new AuthorizeError('Invalid email or password');
  }
  const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET!, { expiresIn: '1h' });
  return { status: 200, data: { token } };
};

export { registerUser, loginUser };