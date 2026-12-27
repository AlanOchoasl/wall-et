use wall_et_motor::commands::expense_split as motor;

use crate::application::error::AppError;
use crate::application::expense_split_dtos::{ExpenseSplitDto, PaymentInputDto};

#[tauri::command]
pub fn split_expenses(payments: Vec<PaymentInputDto>) -> Result<ExpenseSplitDto, AppError> {
    motor::split_expenses(payments)
}
