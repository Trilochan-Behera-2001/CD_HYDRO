import { createTheme } from "@mui/material/styles";

const theme = createTheme({
  components: {
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          height: "36px !important",             
          padding: "0 10px !important",
        },
        input: {
          padding: "6px 10px",     
          fontSize: "14px",
        },
      },
    },

    MuiSelect: {
      styleOverrides: {
        outlined: {
        //   height: "36px !important",             
        },
      },
    },
        MuiButton: {
      styleOverrides: {
        root: {    
            padding:" 5px 10px !important",
            fontSize: "12px !important"
        },
      },
    },
  },
});

export default theme;
