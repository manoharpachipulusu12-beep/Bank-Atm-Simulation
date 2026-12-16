/*
  POCKET BANK - Banking and ATM System
  All data is kept in arrays of structures.
  Every operation has its own function, and the switch in
  runOperation() calls the correct function.

  Run in terminal :  gcc main.c -o pocketbank   and then   ./pocketbank
*/

#include <stdio.h>
#include <string.h>
#include "helper.h"

#define MAX 200                  /* number of accounts */
#define MAX_TRANSACTIONS 2000
#define SAVINGS_MINIMUM 500
#define CURRENT_MINIMUM 1000
#define ATM_LIMIT 10000          /* most money in one ATM withdrawal */
#define AMOUNT_LIMIT 1000000     /* most money in one operation */
#define BALANCE_LIMIT 100000000  /* most money in one account */

/* ---------- Structures ---------- */

struct Account {
    int number;
    char name[50];
    char phone[15];
    char address[80];
    char type[10];       /* Savings or Current */
    char pin[5];
    int balance;
    int openedDate;
    int wrongPinCount;
    char status[10];     /* Active, Blocked or Closed */
};

struct Transaction {
    int id;
    int accountNumber;
    char type[15];       /* Deposit, Withdraw, Transfer in, Transfer out */
    int amount;
    int balanceAfter;
    int otherAccount;    /* 0 when there is no other account */
    int date;
    char time[6];
};

/* ---------- Data ---------- */

struct Account accounts[MAX];
struct Transaction transactions[MAX_TRANSACTIONS];

int accountCount = 0;
int transactionCount = 0;

/* ---------- Small functions used by many operations ---------- */

int findAccount(int number) {
    int i;
    for (i = 0; i < accountCount; i++) {
        if (accounts[i].number == number) return i;
    }
    return -1;
}

int minimumBalance(int a) {
    if (strcmp(accounts[a].type, "Current") == 0) return CURRENT_MINIMUM;
    return SAVINGS_MINIMUM;
}

/* Gives 1 when money can be moved in this account, or shows the problem */
int canUseAccount(int a) {
    if (a == -1) {
        showError("Account not found");
        return 0;
    }
    if (strcmp(accounts[a].status, "Active") != 0) {
        sprintf(line, "Account %d is %s", accounts[a].number, accounts[a].status);
        showError(line);
        return 0;
    }
    return 1;
}

int isAmountCorrect(int amount) {
    if (amount < 1 || amount > AMOUNT_LIMIT) {
        showError("Amount must be from Rs 1 to Rs 1000000");
        return 0;
    }
    return 1;
}

int isTransactionListFull() {
    if (transactionCount + 2 > MAX_TRANSACTIONS) {
        showError("Transaction list is full");
        return 1;
    }
    return 0;
}

void saveTransaction(int a, char type[], int amount, int otherAccount) {
    transactions[transactionCount].id = 1 + transactionCount;
    transactions[transactionCount].accountNumber = accounts[a].number;
    strcpy(transactions[transactionCount].type, type);
    transactions[transactionCount].amount = amount;
    transactions[transactionCount].balanceAfter = accounts[a].balance;
    transactions[transactionCount].otherAccount = otherAccount;
    transactions[transactionCount].date = today;
    strcpy(transactions[transactionCount].time, timeNow);
    transactionCount++;
}

/* ---------- 1. Create account ---------- */

void createAccount(char name[], char phone[], char address[], char type[], char pin[], int deposit) {
    int a = accountCount;
    if (strlen(name) == 0 || strlen(address) == 0) {
        showError("Enter the name and address");
        return;
    }
    if (strlen(phone) != 10 || !onlyDigits(phone)) {
        showError("Phone number must have 10 digits");
        return;
    }
    if (strcmp(type, "Savings") != 0 && strcmp(type, "Current") != 0) {
        showError("Account type must be Savings or Current");
        return;
    }
    if (strlen(pin) != 4 || !onlyDigits(pin)) {
        showError("PIN must have 4 digits");
        return;
    }
    if (accountCount == MAX) {
        showError("Account list is full");
        return;
    }
    if (isTransactionListFull()) return;

    strcpy(accounts[a].type, type);
    if (deposit < minimumBalance(a) || deposit > AMOUNT_LIMIT) {
        sprintf(line, "First deposit for a %s account must be from Rs %d to Rs %d",
                type, minimumBalance(a), AMOUNT_LIMIT);
        showError(line);
        return;
    }

    accounts[a].number = 50001 + accountCount;
    strcpy(accounts[a].name, name);
    strcpy(accounts[a].phone, phone);
    strcpy(accounts[a].address, address);
    strcpy(accounts[a].pin, pin);
    accounts[a].balance = deposit;
    accounts[a].openedDate = today;
    accounts[a].wrongPinCount = 0;
    strcpy(accounts[a].status, "Active");
    accountCount++;
    saveTransaction(a, "Deposit", deposit, 0);

    sprintf(line, "Account %d opened for %s", accounts[a].number, name);
    showSuccess(line);
}

/* ---------- 2 and 3. All accounts and search ---------- */

char accountHeading[] = "number|name|phone|address|type|balance|opened|status";

void addAccountRow(int a) {
    char dateText[12];
    daysToDate(accounts[a].openedDate, dateText);
    sprintf(line, "%d|%s|%s|%s|%s|%d|%s|%s", accounts[a].number, accounts[a].name,
            accounts[a].phone, accounts[a].address, accounts[a].type,
            accounts[a].balance, dateText, accounts[a].status);
    addLine(line);
}

void allAccounts() {
    int i;
    showSuccess("All accounts");
    startTable("accounts", accountHeading);
    for (i = 0; i < accountCount; i++) addAccountRow(i);
}

void searchAccount(char word[]) {
    int i, found = 0;
    char numberText[12];
    showSuccess("Matching accounts");
    startTable("accounts", accountHeading);
    for (i = 0; i < accountCount; i++) {
        sprintf(numberText, "%d", accounts[i].number);
        if (contains(numberText, word) || contains(accounts[i].name, word)
            || contains(accounts[i].phone, word)) {
            addAccountRow(i);
            found++;
        }
    }
    if (found == 0) showError("No account matches this search");
}

/* ---------- 4. Deposit ---------- */

void deposit(int number, int amount) {
    int a = findAccount(number);
    if (!canUseAccount(a)) return;
    if (!isAmountCorrect(amount)) return;
    if (isTransactionListFull()) return;
    if (accounts[a].balance + amount > BALANCE_LIMIT) {
        showError("This account cannot hold more money");
        return;
    }
    accounts[a].balance = accounts[a].balance + amount;
    saveTransaction(a, "Deposit", amount, 0);
    sprintf(line, "Rs %d deposited. Balance is Rs %d", amount, accounts[a].balance);
    showSuccess(line);
}

/* ---------- 5. Withdraw ---------- */

void withdraw(int number, int amount, char place[]) {
    int a = findAccount(number);
    int balanceAfter;
    if (!canUseAccount(a)) return;
    if (!isAmountCorrect(amount)) return;
    if (isTransactionListFull()) return;

    if (strcmp(place, "ATM") == 0) {
        if (amount % 100 != 0) {
            showError("Enter an amount in multiples of Rs 100");
            return;
        }
        if (amount > ATM_LIMIT) {
            sprintf(line, "ATM limit is Rs %d each time", ATM_LIMIT);
            showError(line);
            return;
        }
    }
    if (amount > accounts[a].balance) {
        showError("Not enough balance");
        return;
    }
    balanceAfter = accounts[a].balance - amount;
    /* The bank desk can pay out the full balance before closing an account */
    if (balanceAfter < minimumBalance(a)
        && !(balanceAfter == 0 && strcmp(place, "BANK") == 0)) {
        sprintf(line, "Minimum balance of Rs %d must stay in the account", minimumBalance(a));
        showError(line);
        return;
    }

    accounts[a].balance = balanceAfter;
    saveTransaction(a, "Withdraw", amount, 0);
    sprintf(line, "Rs %d withdrawn. Balance is Rs %d", amount, accounts[a].balance);
    showSuccess(line);
}

/* ---------- 6. Balance enquiry ---------- */

void balanceEnquiry(int number) {
    int a = findAccount(number);
    if (a == -1) {
        showError("Account not found");
        return;
    }
    sprintf(line, "Balance is Rs %d", accounts[a].balance);
    showSuccess(line);
    startTable("accounts", accountHeading);
    addAccountRow(a);
}

/* ---------- 7 and 8. Mini statement and full statement ---------- */

char transactionHeading[] = "id|account|type|amount|balanceAfter|other|date|time";

void addTransactionRow(int t) {
    char dateText[12];
    daysToDate(transactions[t].date, dateText);
    sprintf(line, "%d|%d|%s|%d|%d|%d|%s|%s", transactions[t].id, transactions[t].accountNumber,
            transactions[t].type, transactions[t].amount, transactions[t].balanceAfter,
            transactions[t].otherAccount, dateText, transactions[t].time);
    addLine(line);
}

/* Shows the newest transactions first, up to the given limit */
void statement(int number, int limit) {
    int t, shown = 0;
    if (findAccount(number) == -1) {
        showError("Account not found");
        return;
    }
    showSuccess("Statement");
    startTable("transactions", transactionHeading);
    for (t = transactionCount - 1; t >= 0 && shown < limit; t--) {
        if (transactions[t].accountNumber == number) {
            addTransactionRow(t);
            shown++;
        }
    }
}

/* ---------- 9. Transfer money ---------- */

void transferMoney(int fromNumber, int toNumber, int amount) {
    int from = findAccount(fromNumber);
    int to = findAccount(toNumber);
    if (!canUseAccount(from)) return;
    if (!canUseAccount(to)) return;
    if (from == to) {
        showError("Choose two different accounts");
        return;
    }
    if (!isAmountCorrect(amount)) return;
    if (isTransactionListFull()) return;
    if (amount > accounts[from].balance) {
        showError("Not enough balance");
        return;
    }
    if (accounts[from].balance - amount < minimumBalance(from)) {
        sprintf(line, "Minimum balance of Rs %d must stay in the account", minimumBalance(from));
        showError(line);
        return;
    }
    if (accounts[to].balance + amount > BALANCE_LIMIT) {
        showError("The other account cannot hold more money");
        return;
    }

    accounts[from].balance = accounts[from].balance - amount;
    accounts[to].balance = accounts[to].balance + amount;
    saveTransaction(from, "Transfer out", amount, toNumber);
    saveTransaction(to, "Transfer in", amount, fromNumber);
    sprintf(line, "Rs %d sent to %s. Balance is Rs %d", amount, accounts[to].name,
            accounts[from].balance);
    showSuccess(line);
}

/* ---------- 10. ATM login ---------- */

void atmLogin(int number, char pin[]) {
    int a = findAccount(number);
    if (!canUseAccount(a)) return;
    if (strcmp(accounts[a].pin, pin) == 0) {
        accounts[a].wrongPinCount = 0;
        sprintf(line, "Welcome %s", accounts[a].name);
        showSuccess(line);
        return;
    }
    accounts[a].wrongPinCount++;
    if (accounts[a].wrongPinCount >= 3) {
        strcpy(accounts[a].status, "Blocked");
        showError("Wrong PIN 3 times. The account is blocked. Visit the bank desk");
    } else {
        sprintf(line, "Wrong PIN. Tries left: %d", 3 - accounts[a].wrongPinCount);
        showError(line);
    }
}

/* ---------- 11. Change PIN ---------- */

void changePin(int number, char oldPin[], char newPin[]) {
    int a = findAccount(number);
    if (!canUseAccount(a)) return;
    if (strcmp(accounts[a].pin, oldPin) != 0) {
        showError("Old PIN is wrong");
        return;
    }
    if (strlen(newPin) != 4 || !onlyDigits(newPin)) {
        showError("New PIN must have 4 digits");
        return;
    }
    if (strcmp(oldPin, newPin) == 0) {
        showError("New PIN must be different from the old PIN");
        return;
    }
    strcpy(accounts[a].pin, newPin);
    showSuccess("PIN changed");
}

/* ---------- 12. Update details ---------- */

void updateDetails(int number, char phone[], char address[]) {
    int a = findAccount(number);
    if (a == -1 || strcmp(accounts[a].status, "Closed") == 0) {
        showError("Account not found or closed");
        return;
    }
    if (strlen(phone) != 10 || !onlyDigits(phone)) {
        showError("Phone number must have 10 digits");
        return;
    }
    if (strlen(address) == 0) {
        showError("Enter the address");
        return;
    }
    strcpy(accounts[a].phone, phone);
    strcpy(accounts[a].address, address);
    showSuccess("Details updated");
}

/* ---------- 13. Block or unblock ---------- */

void blockOrUnblock(int number) {
    int a = findAccount(number);
    if (a == -1 || strcmp(accounts[a].status, "Closed") == 0) {
        showError("Account not found or closed");
        return;
    }
    if (strcmp(accounts[a].status, "Active") == 0) {
        strcpy(accounts[a].status, "Blocked");
        sprintf(line, "Account %d is blocked", number);
    } else {
        strcpy(accounts[a].status, "Active");
        accounts[a].wrongPinCount = 0;
        sprintf(line, "Account %d is active again", number);
    }
    showSuccess(line);
}

/* ---------- 14. Close account ---------- */

void closeAccount(int number) {
    int a = findAccount(number);
    if (!canUseAccount(a)) return;
    if (accounts[a].balance != 0) {
        sprintf(line, "Withdraw the remaining Rs %d before closing", accounts[a].balance);
        showError(line);
        return;
    }
    strcpy(accounts[a].status, "Closed");
    sprintf(line, "Account %d is closed", number);
    showSuccess(line);
}

/* ---------- 15. Bank summary ---------- */

void bankSummary() {
    int i, active = 0, blocked = 0, closed = 0, savings = 0, current = 0;
    long long money = 0, deposits = 0, withdrawals = 0;
    for (i = 0; i < accountCount; i++) {
        money = money + accounts[i].balance;
        if (strcmp(accounts[i].status, "Active") == 0) active++;
        if (strcmp(accounts[i].status, "Blocked") == 0) blocked++;
        if (strcmp(accounts[i].status, "Closed") == 0) closed++;
        if (strcmp(accounts[i].status, "Closed") != 0) {
            if (strcmp(accounts[i].type, "Savings") == 0) savings++;
            else current++;
        }
    }
    for (i = 0; i < transactionCount; i++) {
        if (transactions[i].date == today) {
            if (strcmp(transactions[i].type, "Deposit") == 0) deposits = deposits + transactions[i].amount;
            if (strcmp(transactions[i].type, "Withdraw") == 0) withdrawals = withdrawals + transactions[i].amount;
        }
    }
    showSuccess("Bank summary");
    startTable("summary", "accounts|active|blocked|closed|savings|current|money|deposits|withdrawals");
    sprintf(line, "%d|%d|%d|%d|%d|%d|%lld|%lld|%lld", accountCount, active, blocked, closed,
            savings, current, money, deposits, withdrawals);
    addLine(line);
}

/* ---------- 50. Show everything stored in the arrays ---------- */

void showAllData() {
    int i;
    showSuccess("Data in the C arrays");
    startTable("accounts", "number|name|phone|address|type|balance|opened|status|wrongPins");
    for (i = 0; i < accountCount; i++) {
        char dateText[12];
        daysToDate(accounts[i].openedDate, dateText);
        sprintf(line, "%d|%s|%s|%s|%s|%d|%s|%s|%d", accounts[i].number, accounts[i].name,
                accounts[i].phone, accounts[i].address, accounts[i].type, accounts[i].balance,
                dateText, accounts[i].status, accounts[i].wrongPinCount);
        addLine(line);
    }
    startTable("transactions", transactionHeading);
    for (i = transactionCount - 1; i >= 0; i--) addTransactionRow(i);
}

/* ---------- Sample data ---------- */

/* Moves the clock back, so sample transactions get older dates */
void setSampleTime(int realToday, int daysAgo, char time[]) {
    today = realToday - daysAgo;
    strcpy(timeNow, time);
}

void loadSampleData() {
    int realToday = today;
    char realTime[6];
    strcpy(realTime, timeNow);
    accountCount = 0;
    transactionCount = 0;

    setSampleTime(realToday, 90, "10:15");
    createAccount("Ravi Shankar", "9000000011", "Brodipet, Guntur", "Savings", "1234", 25000);
    createAccount("Sunitha Devi", "9000000012", "Benz Circle, Vijayawada", "Savings", "2345", 18000);
    createAccount("Nikhil Traders", "9000000013", "Main Road, Tenali", "Current", "3456", 150000);
    setSampleTime(realToday, 60, "11:40");
    createAccount("Fatima Begum", "9000000014", "Kothapet, Guntur", "Savings", "4567", 500);
    createAccount("Joseph Paul", "9000000015", "Beach Road, Visakhapatnam", "Savings", "5678", 42000);
    createAccount("Sri Sai Medicals", "9000000016", "Arundelpet, Guntur", "Current", "6789", 80000);
    setSampleTime(realToday, 30, "15:05");
    createAccount("Bhavana Rao", "9000000017", "MVP Colony, Visakhapatnam", "Savings", "7890", 9000);
    createAccount("Manoj Kumar", "9000000018", "Labbipet, Vijayawada", "Savings", "8901", 12500);
    createAccount("Green Leaf Foods", "9000000019", "Auto Nagar, Vijayawada", "Current", "9012", 60000);
    createAccount("Swathi Naidu", "9000000020", "Nagarampalem, Guntur", "Savings", "1122", 3000);

    setSampleTime(realToday, 20, "10:30");
    deposit(50001, 12000);
    withdraw(50001, 3000, "ATM");
    setSampleTime(realToday, 12, "12:10");
    transferMoney(50003, 50006, 15000);
    withdraw(50010, 3000, "BANK");
    closeAccount(50010);
    setSampleTime(realToday, 6, "16:45");
    withdraw(50001, 2000, "ATM");
    deposit(50002, 7500);
    setSampleTime(realToday, 3, "09:50");
    transferMoney(50001, 50005, 4000);
    deposit(50009, 22000);
    setSampleTime(realToday, 1, "14:20");
    deposit(50001, 6500);
    withdraw(50005, 5000, "ATM");
    blockOrUnblock(50008);
    setSampleTime(realToday, 0, "09:30");
    deposit(50006, 18000);
    withdraw(50002, 2500, "ATM");

    today = realToday;
    strcpy(timeNow, realTime);
}

/* ---------- Switch: every operation starts here ---------- */

void runOperation(int choice) {
    char a[100], b[100], c[100], d[100], e[100];

    strcpy(output, "");
    switch (choice) {
        case 1:
            getText(1, a, 50);
            getText(2, b, 15);
            getText(3, c, 80);
            getText(4, d, 10);
            getText(5, e, 10);
            createAccount(a, b, c, d, e, getNumber(6));
            break;
        case 2:
            allAccounts();
            break;
        case 3:
            getText(1, a, 50);
            searchAccount(a);
            break;
        case 4:
            deposit(getNumber(1), getNumber(2));
            break;
        case 5:
            getText(3, a, 10);
            withdraw(getNumber(1), getNumber(2), a);
            break;
        case 6:
            balanceEnquiry(getNumber(1));
            break;
        case 7:
            statement(getNumber(1), 5);
            break;
        case 8:
            statement(getNumber(1), MAX_TRANSACTIONS);
            break;
        case 9:
            transferMoney(getNumber(1), getNumber(2), getNumber(3));
            break;
        case 10:
            getText(2, a, 10);
            atmLogin(getNumber(1), a);
            break;
        case 11:
            getText(2, a, 10);
            getText(3, b, 10);
            changePin(getNumber(1), a, b);
            break;
        case 12:
            getText(2, a, 15);
            getText(3, b, 80);
            updateDetails(getNumber(1), a, b);
            break;
        case 13:
            blockOrUnblock(getNumber(1));
            break;
        case 14:
            closeAccount(getNumber(1));
            break;
        case 15:
            bankSummary();
            break;
        case 50:
            showAllData();
            break;
        default:
            showError("Wrong choice");
    }
}

/* ---------- Terminal menu ---------- */

void readInput(int choice) {
    switch (choice) {
        case 1:
            ask("Name");
            ask("Phone");
            ask("Address");
            ask("Type (Savings or Current)");
            ask("4-digit PIN");
            ask("First deposit");
            break;
        case 3:
            ask("Account number, name or phone");
            break;
        case 4:
            ask("Account number");
            ask("Amount");
            break;
        case 5:
            ask("Account number");
            ask("Amount");
            ask("Place (BANK or ATM)");
            break;
        case 6:
        case 7:
        case 8:
        case 13:
        case 14:
            ask("Account number");
            break;
        case 9:
            ask("From account");
            ask("To account");
            ask("Amount");
            break;
        case 10:
            ask("Account number");
            ask("PIN");
            break;
        case 11:
            ask("Account number");
            ask("Old PIN");
            ask("New PIN");
            break;
        case 12:
            ask("Account number");
            ask("New phone");
            ask("New address");
            break;
    }
}

int main() {
    int choice;
    setClockFromComputer();
    loadSampleData();

    while (1) {
        printf("\n===== POCKET BANK =====\n");
        printf(" 1. Create account       2. All accounts\n");
        printf(" 3. Search account       4. Deposit\n");
        printf(" 5. Withdraw             6. Balance enquiry\n");
        printf(" 7. Mini statement       8. Full statement\n");
        printf(" 9. Transfer money      10. ATM login\n");
        printf("11. Change PIN          12. Update details\n");
        printf("13. Block or unblock    14. Close account\n");
        printf("15. Bank summary        50. Show all data\n");
        printf(" 0. Exit\n");
        choice = readChoice();
        if (choice == 0) break;
        setClockFromComputer();
        strcpy(input, "");
        readInput(choice);
        runOperation(choice);
        printf("\n%s", output);
    }
    return 0;
}
