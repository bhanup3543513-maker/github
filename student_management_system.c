#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define FILENAME   "students.dat"
#define NAME_LEN   50
#define COURSE_LEN 30

typedef struct {
    int  roll_no;
    char name[NAME_LEN];
    char course[COURSE_LEN];
    int  age;
    float marks;
} Student;

/* -------- Function Prototypes -------- */
void addStudent();
void viewAllStudents();
void searchStudent();
void updateStudent();
void deleteStudent();
int  countRecords();
void clearInputBuffer();
void pause_screen();

/* ============================================================
   MAIN MENU
   ============================================================ */
int main() {
    int choice;

    while (1) {
        printf("\n===================================\n");
        printf("   STUDENT MANAGEMENT SYSTEM\n");
        printf("===================================\n");
        printf("1. Add Student\n");
        printf("2. View All Students\n");
        printf("3. Search Student (by Roll No)\n");
        printf("4. Update Student\n");
        printf("5. Delete Student\n");
        printf("6. Exit\n");
        printf("===================================\n");
        printf("Enter your choice: ");

        if (scanf("%d", &choice) != 1) {
            clearInputBuffer();
            printf("Invalid input! Please enter a number.\n");
            continue;
        }
        clearInputBuffer();

        switch (choice) {
            case 1: addStudent();        break;
            case 2: viewAllStudents();   break;
            case 3: searchStudent();     break;
            case 4: updateStudent();     break;
            case 5: deleteStudent();     break;
            case 6:
                printf("Exiting... Goodbye!\n");
                exit(0);
            default:
                printf("Invalid choice! Try again.\n");
        }
    }
    return 0;
}

/* -------- Utility: clear leftover input (e.g. newline) -------- */
void clearInputBuffer() {
    int c;
    while ((c = getchar()) != '\n' && c != EOF);
}

void pause_screen() {
    printf("\nPress Enter to continue...");
    getchar();
}

/* -------- Utility: count how many records exist in file -------- */
int countRecords() {
    FILE *fp = fopen(FILENAME, "rb");
    if (fp == NULL) return 0;

    Student temp;
    int count = 0;
    while (fread(&temp, sizeof(Student), 1, fp) == 1) count++;
    fclose(fp);
    return count;
}

/* ============================================================
   ADD STUDENT
   ============================================================ */
void addStudent() {
    Student s;
    FILE *fp = fopen(FILENAME, "ab");   /* append binary */
    if (fp == NULL) {
        printf("Error opening file!\n");
        return;
    }

    printf("\n--- Add New Student ---\n");
    printf("Enter Roll No: ");
    scanf("%d", &s.roll_no);
    clearInputBuffer();

    /* Prevent duplicate roll numbers */
    FILE *check = fopen(FILENAME, "rb");
    if (check != NULL) {
        Student temp;
        while (fread(&temp, sizeof(Student), 1, check) == 1) {
            if (temp.roll_no == s.roll_no) {
                printf("Error: Roll No %d already exists!\n", s.roll_no);
                fclose(check);
                fclose(fp);
                return;
            }
        }
        fclose(check);
    }

    printf("Enter Name: ");
    fgets(s.name, NAME_LEN, stdin);
    s.name[strcspn(s.name, "\n")] = '\0';   /* strip newline */

    printf("Enter Course: ");
    fgets(s.course, COURSE_LEN, stdin);
    s.course[strcspn(s.course, "\n")] = '\0';

    printf("Enter Age: ");
    scanf("%d", &s.age);

    printf("Enter Marks: ");
    scanf("%f", &s.marks);
    clearInputBuffer();

    fwrite(&s, sizeof(Student), 1, fp);
    fclose(fp);

    printf("Student added successfully!\n");
}

/* ============================================================
   VIEW ALL STUDENTS
   ============================================================ */
void viewAllStudents() {
    FILE *fp = fopen(FILENAME, "rb");
    if (fp == NULL) {
        printf("\nNo records found!\n");
        return;
    }

    Student s;
    int found = 0;

    printf("\n%-10s %-20s %-15s %-5s %-6s\n",
           "Roll No", "Name", "Course", "Age", "Marks");
    printf("---------------------------------------------------------\n");

    while (fread(&s, sizeof(Student), 1, fp) == 1) {
        printf("%-10d %-20s %-15s %-5d %-6.2f\n",
               s.roll_no, s.name, s.course, s.age, s.marks);
        found = 1;
    }

    if (!found) printf("No records found!\n");
    fclose(fp);
}

/* ============================================================
   SEARCH STUDENT (by roll number)
   ============================================================ */
void searchStudent() {
    int roll, found = 0;
    Student s;

    printf("\nEnter Roll No to search: ");
    scanf("%d", &roll);
    clearInputBuffer();

    FILE *fp = fopen(FILENAME, "rb");
    if (fp == NULL) {
        printf("No records found!\n");
        return;
    }

    while (fread(&s, sizeof(Student), 1, fp) == 1) {
        if (s.roll_no == roll) {
            printf("\n--- Student Found ---\n");
            printf("Roll No : %d\n", s.roll_no);
            printf("Name    : %s\n", s.name);
            printf("Course  : %s\n", s.course);
            printf("Age     : %d\n", s.age);
            printf("Marks   : %.2f\n", s.marks);
            found = 1;
            break;
        }
    }

    if (!found) printf("Student with Roll No %d not found!\n", roll);
    fclose(fp);
}

/* ============================================================
   UPDATE STUDENT
   ============================================================ */
void updateStudent() {
    int roll, found = 0;
    Student s;

    printf("\nEnter Roll No to update: ");
    scanf("%d", &roll);
    clearInputBuffer();

    FILE *fp = fopen(FILENAME, "rb+");
    if (fp == NULL) {
        printf("No records found!\n");
        return;
    }

    while (fread(&s, sizeof(Student), 1, fp) == 1) {
        if (s.roll_no == roll) {
            found = 1;
            printf("Current details -> Name: %s, Course: %s, Age: %d, Marks: %.2f\n",
                   s.name, s.course, s.age, s.marks);

            printf("Enter New Name: ");
            fgets(s.name, NAME_LEN, stdin);
            s.name[strcspn(s.name, "\n")] = '\0';

            printf("Enter New Course: ");
            fgets(s.course, COURSE_LEN, stdin);
            s.course[strcspn(s.course, "\n")] = '\0';

            printf("Enter New Age: ");
            scanf("%d", &s.age);

            printf("Enter New Marks: ");
            scanf("%f", &s.marks);
            clearInputBuffer();

            /* rewind by one record and overwrite it in place */
            fseek(fp, -(long)sizeof(Student), SEEK_CUR);
            fwrite(&s, sizeof(Student), 1, fp);

            printf("Record updated successfully!\n");
            break;
        }
    }

    if (!found) printf("Student with Roll No %d not found!\n", roll);
    fclose(fp);
}

/* ============================================================
   DELETE STUDENT
   ============================================================ */
void deleteStudent() {
    int roll, found = 0;
    Student s;

    printf("\nEnter Roll No to delete: ");
    scanf("%d", &roll);
    clearInputBuffer();

    FILE *fp = fopen(FILENAME, "rb");
    if (fp == NULL) {
        printf("No records found!\n");
        return;
    }

    FILE *temp = fopen("temp.dat", "wb");
    if (temp == NULL) {
        printf("Error creating temp file!\n");
        fclose(fp);
        return;
    }

    while (fread(&s, sizeof(Student), 1, fp) == 1) {
        if (s.roll_no == roll) {
            found = 1;   /* skip writing this record = delete it */
            continue;
        }
        fwrite(&s, sizeof(Student), 1, temp);
    }

    fclose(fp);
    fclose(temp);

    remove(FILENAME);
    rename("temp.dat", FILENAME);

    if (found)
        printf("Student with Roll No %d deleted successfully!\n", roll);
    else
        printf("Student with Roll No %d not found!\n", roll);
}