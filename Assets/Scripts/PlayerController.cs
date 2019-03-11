using System.Collections;
using System.Collections.Generic;
using UnityEngine;

public class PlayerController : MonoBehaviour
{
    public float speed;
    public float jumpSpeed;

    public LayerMask groundLayer;
    public Transform groundCheck;

    private float movement;
    private bool jump = false;
    private bool grounded;
    private bool facingRight = true;
    private Rigidbody2D rb;
    // Start is called before the first frame update
    void Start()
    {
        rb = GetComponent<Rigidbody2D>();
    }

    private void Update()
    {
        if (Input.GetButtonDown("Jump"))
        {
            jump = true;
        }
    }

    private void FixedUpdate()
    {
        movement = Input.GetAxis("Horizontal");
        rb.velocity = new Vector2(movement * speed, rb.velocity.y);

        grounded = Physics2D.OverlapCircle(groundCheck.position, 0.1f, groundLayer);
        
        if (grounded && jump)
        {
            rb.velocity = new Vector2(rb.velocity.x, jumpSpeed);
        }
        
        if (movement > 0 && !facingRight || movement < 0 && facingRight)
        {
            Flip();
        }

        jump = false;
    }

    void Flip()
    {
        facingRight = !facingRight;

        Vector3 tmpScale = transform.localScale;
        tmpScale.x = tmpScale.x * -1;
        transform.localScale = tmpScale;
    }
}
