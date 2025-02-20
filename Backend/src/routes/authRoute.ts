import { Router } from 'express';
import { UserRegisterDTO, UserLoginDTO } from '../dto';
import { registerUser, loginUser } from '../service/authService';


const authRouter = Router();


authRouter.post('/register', async (req, res) => {
  const userRegisterDTO: UserRegisterDTO = req.body;
  const result = await registerUser(userRegisterDTO);
  res.status(result.status).json(result.data);
});


authRouter.post('/login', async (req, res) => {
  const userLoginDTO: UserLoginDTO = req.body;
  const result = await loginUser(userLoginDTO);
  res.status(result.status).json(result.data);
});

export default authRouter;