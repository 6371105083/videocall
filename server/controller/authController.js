const User = require("../models/User");
const bcrypt = require("bcryptjs");

const registerUser = async (req, res) => {
    try{
        const { 
            firstName,
            lastName,
            email,
            phoneNo,
            password
        } = req.body;

        //check if email already exists
        const existingUser = await User.findOne({
            where: { email }
        });

        if(existingUser) {
            return res.status(400).json({
                message: "Email already exists"
            });
        }

        //Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        //save user
        await User.create({
            firstName,
            lastName,
            email,
            phoneNo,
            password: hashedPassword
        });

        res.status(201).json({
            message: "Registration Successful"
        });
    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }

};

module.exports = { registerUser };