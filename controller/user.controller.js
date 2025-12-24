import User from "../model/User.model.js";
import crypto from "crypto";
import nodemailer from "nodemailer";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";


const registerUser = async (req, res) => {
  // get data
  //validate
  // check if user already exists
  // create a user in database
  //create a verification token
  // save token in database
  // send token as email to user
  // send success status to user

  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({
      message: "All fields are required",
    });
  }

  try {
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({
        message: "User already exists",
      });
    }

    const user = await User.create({
      name,
      email,
      password,
    });
    console.log(user);
    if (!user) {
      return res.status(400).json({
        message: "User not registered",
      });
    }

    const token = crypto.randomBytes(32).toString("hex");
    console.log(token);
    user.verificationToken = token;

    await user.save();

    //send email
    const transporter = nodemailer.createTransport({
      host: process.env.MAILTRAP_HOST,
      port: process.env.MAILTRAP_PORT,
      secure: false, // true for port 465, false for other ports
      auth: {
        user: process.env.MAILTRAP_USERNAME,
        pass: process.env.MAILTRAP_PASSWORD,
      },
    });

    const mailOption = {
      from: process.env.MAILTRAP_SENDEREMAIL,
      to: user.email,
      subject: "Verify your email", // Subject line
      text: `Please click on the following link:
      ${process.env.BASE_URL}/api/v1/users/verify/${token}
      `,
    };

    await transporter.sendMail(mailOption);

    res.status(201).json({
      message: "User registered successfully",
      success: true,
    });
  } catch (error) {
    res.status(400).json({
      message: "User not registered ",
      error,
      success: false,
    });
  } 
};

const verifyUser = async (req, res) => {
  //get token from url
  //validate
  // find user based on token
  //if not
  // set isVerified field to true
  // remove verification token
  // save
  //return response

    const { token } = req.params;
    console.log(token);
    if (!token) {
        return res.status(400).json({
        message: "Invalid token",
        });
    }
    const user = await User.findOne({ verificationToken: token });

    if (!user) {
        return res.status(400).json({
        message: "Invalid token",
        });
    }
    user.isVerified = true;
    user.verificationToken = undefined;
    await user.save();

    return res.status(200).json({
        message: "User verified successfully",
        success: true
    })
};

const login = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({
      message: "All fields are required",
    });
  }

  try {
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({
        message: "Invalid email or password",
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    console.log(isMatch);

    if (!isMatch) {
      return res.status(400).json({
        message: "Invalid email or password",
      });
    }

    //

    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET,
      {
        expiresIn: "24h",
      }
    );
    const cookieOptions = {
      httpOnly: true,
      secure: true,
      maxAge: 24 * 60 * 60 * 1000,
    };
    res.cookie("token", token, cookieOptions);

    res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        role: user.role,
      },
    });
  } catch (error) {
    res.status(400).json({
        message: "User not logged in ",
        error: error.message,
        success: false,
      });
  }
};

const getMe = async (req, res) => {
    try {
      const user = await User.findById(req.user.id).select('-password')
      if(!user) return res.status(400).json({ success: false, message: "User not found" })


      res.status(200).json({
        success: true,
        user
      })
      
    } catch (error) {
        return res.status(400).json({
          success: false,
          message: "User profile not found"
        })
    }
}

const logoutUser = async (req, res) => {
    try {
        res.cookie('token','', {
          expires: new Date(0),
          httpOnly: true,
          secure: true
        })

      res.status(200).json({
        success: true,
        message: "Logged out successfully"
      }) 
    } catch (error) {
        return res.status(400).json({
          success: false,
          message: "User profile not found"
        })
    }
}

const forgotPassword = async (req, res) => {
    try {
      //get email
      //find user based on email
      //reset token + reset expiry => Date.now() + 10*60*1000
      //user.save()
      //send email => design url 
      const { email } = req.body; 
      const user = await User.findOne({ email });
      if(!user) return res.status(400).json({ success: false, message: "User not found" });
      
      const token = crypto.randomBytes(32).toString("hex");

      user.resetPasswordToken = token;
      user.resetPasswordExpires = new Date() + 10*60*60*1000;

      await user.save()

      const transporter = nodemailer.createTransport({
        host: process.env.MAILTRAP_HOST,
        port: process.env.MAILTRAP_PORT,
        secure: false, // true for port 465, false for other ports
        auth: {
          user: process.env.MAILTRAP_USERNAME,
          pass: process.env.MAILTRAP_PASSWORD,
        },
      });
  
      const mailOption = {
        from: process.env.MAILTRAP_SENDEREMAIL,
        to: user.email,
        subject: "Reset Password", // Subject line
        text: `This link will expire in 1 hours:
        ${process.env.BASE_URL}/api/v1/users/resetpassword/${token}
        `,
      };
  
      await transporter.sendMail(mailOption);
        

      return res.status(200).json({
        success: true,
        message: "Password reset link sent to your email."
      });

    } catch (error) {
        return res.status(400).json({
          success: false,
          message: error.message
        })
    }
}

const resetPassword = async (req, res) => {
    try {
      //collect token from params
      //password from req.body
      //find user
      //
      const { token } = req.params;
      const { password } = req.body;

      if(!token || !password) {
        return res.status(400).json({
          success: false,
          message: "Invalid Token or password"
        })
      }

      const user = await User.findOne({ 
        resetPasswordToken: token,
        resetPasswordExpires: { $gt: Date.now() }
      })


      if(!user) {
        return res.status(400).json({
          success: false,
          message: "Invalid or expired token"
        })
      }
      // set password in user
      user.password = password;
      // resetToken, resetExpiry => reset
      user.resetPasswordToken = undefined;
      user.resetPasswordExpires = undefined;
      // user.save()
      await user.save();

      return res.status(200).json({
        success: true,
        message: "Password reset Done!"
      })
    } catch (error) {
        return res.status(400).json({
          success: false,
          message: "Internal Server Error",
          error: error.message
        })
    }
}

export { registerUser, verifyUser, login, forgotPassword, logoutUser , getMe, resetPassword };
