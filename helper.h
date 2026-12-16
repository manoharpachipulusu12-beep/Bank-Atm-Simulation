/*
  Helper functions used by main.c.
  They read values from the input text, write the result text
  and work with dates. The operations are all in main.c.
*/

#include <stdio.h>
#include <string.h>
#include <stdlib.h>
#include <ctype.h>
#include <time.h>

/* ---------- Text passed between the screen and this program ---------- */

char input[2000];        /* values from the form, separated by | */
char output[90000];      /* result sent back to the screen */
char line[600];          /* one line of the result */
int today;               /* today's date as a day number */
char timeNow[6];         /* current time, for example 14:30 */

/* These two functions let the web page reach the input and output arrays */
char *getInput() { return input; }
char *getOutput() { return output; }

/* ---------- Small helper functions ---------- */

/* Copies one value from the input. Position 1 is the first value. */
void getText(int position, char text[], int size) {
    int i, current = 1, length = 0;
    for (i = 0; input[i] != '\0'; i++) {
        if (input[i] == '|') {
            current++;
        } else if (current == position && length < size - 1) {
            text[length] = input[i];
            length++;
        }
    }
    text[length] = '\0';
}

int onlyDigits(char text[]) {
    int i;
    if (text[0] == '\0') return 0;
    for (i = 0; text[i] != '\0'; i++) {
        if (!isdigit((unsigned char)text[i])) return 0;
    }
    return 1;
}

/* Reads a whole number from the input. Gives -1 when it is not a number. */
int getNumber(int position) {
    char text[20];
    getText(position, text, 20);
    if (!onlyDigits(text) || strlen(text) > 9) return -1;
    return atoi(text);
}

void addLine(char text[]) {
    if (strlen(output) + strlen(text) + 2 < sizeof(output)) {
        strcat(output, text);
        strcat(output, "\n");
    }
}

void showSuccess(char message[]) {
    strcpy(output, "OK|");
    strcat(output, message);
    strcat(output, "\n");
}

void showError(char message[]) {
    strcpy(output, "ERROR|");
    strcat(output, message);
    strcat(output, "\n");
}

void startTable(char name[], char headings[]) {
    addLine("");
    strcat(output, "TABLE|");
    addLine(name);
    addLine(headings);
}

/* Compares two texts, ignoring capital and small letters */
int sameText(char a[], char b[]) {
    int i;
    for (i = 0; a[i] != '\0' || b[i] != '\0'; i++) {
        if (tolower((unsigned char)a[i]) != tolower((unsigned char)b[i])) return 0;
    }
    return 1;
}

/* Checks whether word is inside text. An empty word always matches. */
int contains(char text[], char word[]) {
    int i, j;
    if (word[0] == '\0') return 1;
    for (i = 0; text[i] != '\0'; i++) {
        j = 0;
        while (word[j] != '\0'
               && tolower((unsigned char)text[i + j]) == tolower((unsigned char)word[j])) {
            j++;
        }
        if (word[j] == '\0') return 1;
    }
    return 0;
}

/* ---------- Dates: 1 January 2000 is day number 1 ---------- */

int daysInMonth(int month, int year) {
    int days[13] = {0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31};
    if (month == 2 && year % 4 == 0) return 29;
    return days[month];
}

/* "2026-12-16" to a day number. Gives 0 when the date is wrong. */
int dateToDays(char date[]) {
    int year, month, day, i, total = 0;
    if (sscanf(date, "%d-%d-%d", &year, &month, &day) != 3) return 0;
    if (year < 2000 || year > 2099 || month < 1 || month > 12) return 0;
    if (day < 1 || day > daysInMonth(month, year)) return 0;
    for (i = 2000; i < year; i++) {
        if (i % 4 == 0) total = total + 366;
        else total = total + 365;
    }
    for (i = 1; i < month; i++) total = total + daysInMonth(i, year);
    return total + day;
}

/* Day number to "2026-12-16". Day 0 becomes "-". */
void daysToDate(int days, char date[]) {
    int year = 2000, month = 1, yearDays = 366;
    if (days <= 0) {
        strcpy(date, "-");
        return;
    }
    while (days > yearDays) {
        days = days - yearDays;
        year++;
        if (year % 4 == 0) yearDays = 366;
        else yearDays = 365;
    }
    while (days > daysInMonth(month, year)) {
        days = days - daysInMonth(month, year);
        month++;
    }
    sprintf(date, "%04d-%02d-%02d", year, month, days);
}

/* The web page sends the date and time, for example 2026-12-16|14:30 */
void setClock() {
    char date[20];
    getText(1, date, 20);
    getText(2, timeNow, 6);
    today = dateToDays(date);
}

/* ---------- Used only by the terminal menu ---------- */

void setClockFromComputer() {
    time_t seconds = time(NULL);
    strftime(input, 30, "%Y-%m-%d|%H:%M", localtime(&seconds));
    setClock();
}

/* Asks for one value and adds it to the input */
void ask(char question[]) {
    char answer[200];
    printf("%s: ", question);
    if (fgets(answer, 200, stdin) == NULL) answer[0] = '\0';
    answer[strcspn(answer, "\r\n")] = '\0';
    if (strlen(input) + strlen(answer) + 2 < sizeof(input)) {
        strcat(input, answer);
        strcat(input, "|");
    }
}

int readChoice() {
    char answer[20];
    printf("Enter your choice: ");
    if (fgets(answer, 20, stdin) == NULL) return 0;
    answer[strcspn(answer, "\r\n")] = '\0';
    if (!onlyDigits(answer)) return -1;     /* not a number: wrong choice */
    return atoi(answer);
}
