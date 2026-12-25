import { createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import type { SelectedTable } from "@/types/table";

interface CustomerState {
    orderId: string;
    customerName: string;
    customerPhone: string;
    guests: number;
    table: SelectedTable | null;
}

interface CustomerDetails {
    name: string;
    phone: string;
    guests: number;
}

const initialState: CustomerState = {
    orderId: "",
    customerName: "",
    customerPhone: "",
    guests: 0,
    table: null
}


const customerSlice = createSlice({
    name : "customer",
    initialState,
    reducers : {
        setCustomer: (state, action: PayloadAction<CustomerDetails>) => {
            const { name, phone, guests } = action.payload;
            state.orderId = `${Date.now()}`;
            state.customerName = name;
            state.customerPhone = phone;
            state.guests = guests;
        },

        removeCustomer: (state) => {
            state.customerName = "";
            state.customerPhone = "";
            state.guests = 0;
            state.table = null;
        },

        updateTable: (state, action: PayloadAction<{ table: SelectedTable }>) => {
            state.table = action.payload.table;
        }

    }
})


export const { setCustomer, removeCustomer, updateTable } = customerSlice.actions;
export default customerSlice.reducer;