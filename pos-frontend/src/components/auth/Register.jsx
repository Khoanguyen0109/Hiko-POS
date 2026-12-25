import { useState, useEffect } from "react";
import { enqueueSnackbar } from "notistack";
import { useDispatch, useSelector } from "react-redux";
import { registerUser, clearError } from "../../redux/slices/userSlice";
import { USER_ROLE } from "@/constants/roles";
import PropTypes from "prop-types";

const Register = ({setIsRegister}) => {
  const dispatch = useDispatch();
  const { loading, error } = useSelector((state) => state.user);
  
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    role: USER_ROLE.USER,
  });

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    dispatch(registerUser(formData))
      .unwrap()
      .then(() => {
        enqueueSnackbar("Registration successful!", { variant: "success" });
        setFormData({
          name: "",
          email: "",
          phone: "",
          password: "",
          role: USER_ROLE.USER,
        });
        
        setTimeout(() => {
          setIsRegister(false);
        }, 1500);
      })
      .catch((error) => {
        enqueueSnackbar(error, { variant: "error" });
      });
  };

  // Clear error when component unmounts
  useEffect(() => {
    return () => {
      if (error) {
        dispatch(clearError());
      }
    };
  }, [error, dispatch]);

  return (
    <div>
      <form onSubmit={handleSubmit}>
        <div>
          <label className="block text-content-muted mb-2 text-sm font-medium">
            Employee Name
          </label>
          <div className="flex item-center rounded-lg p-5 px-4 bg-surface-raised">
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="Enter employee name"
              className="bg-transparent flex-1 text-white focus:outline-none"
              required
            />
          </div>
        </div>
        <div>
          <label className="block text-content-muted mb-2 mt-3 text-sm font-medium">
            Employee Email (Optional)
          </label>
          <div className="flex item-center rounded-lg p-5 px-4 bg-surface-raised">
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="Enter employee email (optional)"
              className="bg-transparent flex-1 text-white focus:outline-none"
            />
          </div>
        </div>
        <div>
          <label className="block text-content-muted mb-2 mt-3 text-sm font-medium">
            Employee Phone
          </label>
          <div className="flex item-center rounded-lg p-5 px-4 bg-surface-raised">
            <input
              type="text"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              placeholder="Enter employee phone number (10 digits)"
              className="bg-transparent flex-1 text-white focus:outline-none"
              required
            />
          </div>
        </div>
        <div>
          <label className="block text-content-muted mb-2 mt-3 text-sm font-medium">
            Password
          </label>
          <div className="flex item-center rounded-lg p-5 px-4 bg-surface-raised">
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="Enter password"
              className="bg-transparent flex-1 text-white focus:outline-none"
              required
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg mt-6 py-3 text-lg bg-brand text-content font-bold disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? "Signing up..." : "Sign up"}
        </button>
      </form>
    </div>
  );
};

Register.propTypes = {
  setIsRegister: PropTypes.func.isRequired
}

export default Register;
